import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { payloads, toHex } from '@/core';
import { clientFor, parseResponse } from '@/shared/api/client';
import { LogosError } from '@/shared/api/errors';
import { logos, type EconomyInfo } from '@/shared/api/logos';
import { magicSignIn } from '@/shared/api/magic';
import { getPublicKey, readToken, removeToken, saveToken } from '@/shared/keys';
import { earn } from '@/shared/lib/progress';
import { shareFile } from '@/shared/lib/share';
import { isoDay, now } from '@/shared/lib/time';
import { useSession } from '@/shared/stores/session';
import { addEconomy, findEconomy, signPayload } from '@/shared/sync';

type Stored = { server: string; username: string; ticket: string };
const stored = async (): Promise<Stored> => {
  const t = await readToken();
  if (!t) throw new Error('Sign in to Magic first.');
  return JSON.parse(t) as Stored;
};

/** Shows who is signed in after a restart. The ticket itself stays in secure storage. */
export async function hydrateOperator() {
  const t = await readToken().catch(() => undefined);
  if (t) {
    const { server, username } = JSON.parse(t) as Stored;
    useSession.getState().setOperator({ server, username });
  }
}

export const useSignIn = () =>
  useMutation({
    mutationFn: async (v: { server: string; username: string; password: string }) => {
      const ticket = await magicSignIn(v.server, v.username, v.password);
      await saveToken(JSON.stringify({ server: v.server, username: v.username, ticket } satisfies Stored));
      useSession.getState().setOperator({ server: v.server, username: v.username });
    },
  });
export async function signOut() {
  await removeToken();
  useSession.getState().setOperator(null);
}

/** One operator call with the Magic ticket. An expired one signs the operator out, so the app says what to do. */
async function operate<T>(work: (server: string, ticket: string) => Promise<T>): Promise<T> {
  const { server, ticket } = await stored();
  try {
    return await work(server, ticket);
  } catch (e) {
    if (e instanceof LogosError && e.status === 401) {
      await signOut();
      throw new Error('Your Magic login ran out. Sign in again.');
    }
    throw e;
  }
}

const post = (path: string, body: Record<string, unknown> = {}) =>
  operate((s, t) => clientFor(s).post(path, body, t));

/** What this server holds now: an economy, or nothing yet. */
export function useServer() {
  const server = useSession((s) => s.operator?.server);
  return useQuery({
    queryKey: ['operator', server, 'economy'],
    enabled: !!server,
    queryFn: async (): Promise<{ info: EconomyInfo | null }> => {
      try {
        return { info: await logos.economy(server as string) };
      } catch (e) {
        // A server with no economy answers with an error or an empty body.
        if (
          e instanceof LogosError &&
          (e.kind === 'not-found' || e.kind === 'response' || e.status === 400 || e.status === 409)
        )
          return { info: null };
        throw e;
      }
    },
  });
}
export function useServerCheckpoints() {
  const server = useSession((s) => s.operator?.server);
  return useQuery({
    queryKey: ['operator', server, 'checkpoints'],
    enabled: !!server,
    queryFn: () => logos.checkpoints(server as string, undefined, { limit: 50 }),
  });
}
export function useReplica() {
  const server = useSession((s) => s.operator?.server);
  return useQuery({
    queryKey: ['operator', server, 'replica'],
    enabled: !!server,
    queryFn: async () =>
      ((await clientFor(server as string).get('replica')) ?? null) as {
        source?: string;
        status?: string;
        error?: string | null;
        synced?: string;
      } | null,
  });
}

function useOperation<V, R>(run: (v: V) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: () => client.invalidateQueries({ queryKey: ['operator'] }),
  });
}
export const useProposeCheckpoint = () => useOperation<void, unknown>(() => post('checkpoints'));
export const useRequestSquash = () => useOperation((checkpoint: string) => post('squashes', { checkpoint }));
export const useStartReplica = () => useOperation((source: string) => post('replica', { source }));
export const useSyncReplica = () => useOperation<void, unknown>(() => post('replica-sync'));

export type Genesis = { name: string; currency: string; symbol: string; precision: string; supply: string };
export const buildGenesis = (g: Genesis, server: string) =>
  payloads.genesis({
    name: g.name,
    currency: g.currency,
    symbol: g.symbol,
    precision: g.precision,
    initial_supply: g.supply,
    founder: getPublicKey() as string,
    nonce: toHex(globalThis.crypto.getRandomValues(new Uint8Array(16))),
    server,
  });

/** The founder signs on this phone; the Magic login only lets the server accept it. */
export const useCreateEconomy = () =>
  useOperation(async (built: ReturnType<typeof buildGenesis>) => {
    const { signature } = await signPayload(built, 'Sign the genesis');
    const { type: _type, version: _version, ...fields } = built.fields;
    await post('genesis', { ...fields, signature });
    const server = built.fields.server;
    const added = await addEconomy(await findEconomy(built.id, server), server);
    return { economy: added.economy, xp: earn('founder') };
  });

/* Backups: logos-backup/1. They hold no key, and a restore checks every entry and signature. */

export type TakenBackup = {
  uri: string;
  name: string;
  size: number;
  entry: string;
  stateHash: string;
  at: number;
};
export const useTakeBackup = () =>
  useOperation<void, TakenBackup>(() =>
    operate(async (server) => {
      const text = await clientFor(server).text('backup');
      const b = parseResponse(text) as {
        format?: string;
        economy?: string;
        state_hash?: string;
        entries?: { sequence: string }[];
      };
      if (b.format !== 'logos-backup/1' || !b.entries?.length)
        throw new Error("The server's answer isn't a LOGOS backup.");
      const entry = String(b.entries[b.entries.length - 1].sequence);
      const name = `logos-${(b.economy ?? '').slice(0, 8)}-${isoDay(now())}-entry-${entry}.json`;
      const file = new File(Paths.cache, name);
      if (file.exists) file.delete();
      file.writeSync(text);
      return { uri: file.uri, name, size: text.length, entry, stateHash: b.state_hash ?? '', at: now() };
    }),
  );
export const shareBackup = (b: TakenBackup) => shareFile(b.uri, b.name);

async function pickBackup(): Promise<{ name: string; body: Record<string, unknown> } | undefined> {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (r.canceled) return undefined;
  const file = new File(r.assets[0].uri);
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(file.textSync()) as Record<string, unknown>;
  } catch {
    throw new Error("That isn't a LOGOS backup.");
  }
  if (body.format !== 'logos-backup/1') throw new Error("That isn't a LOGOS backup.");
  return { name: r.assets[0].name, body };
}
/** undefined when the person closed the file picker. */
const withFile = (path: 'verify' | 'restore') => async () => {
  const file = await pickBackup();
  if (!file) return undefined;
  await post(path, file.body);
  return file.name;
};
export const useVerifyBackup = () => useOperation<void, string | undefined>(withFile('verify'));
export const useRestoreBackup = () => useOperation<void, string | undefined>(withFile('restore'));
