import { File, Paths } from 'expo-file-system';
import {
  exportPkcs8,
  formats,
  fromBase64,
  generateKeyPair,
  hashlockOf,
  importPkcs8,
  sign,
  toBase64,
  type payloads,
} from '@/core';
import { listContacts, saveContact } from '@/shared/db/contacts';
import { listEconomies } from '@/shared/db/economies';
import { isOpen, listTrades } from '@/shared/db/trades';
import { deleteSetting, getSetting, setSetting } from '@/shared/db/settings';
import { isoDay, now } from '@/shared/lib/time';
import {
  deriveKey,
  open,
  openWith,
  seal,
  SCRYPT_N,
  type BackupContents,
  type DerivedKey,
} from './backup-file';
import { hasPasscode } from './lock';
import { getDelegatePublicKey, getPublicKey } from './public-key';
import {
  BACKUP,
  delegateService,
  has,
  KeyUnavailableError,
  MAIN,
  read,
  remove,
  save,
  secretService,
  services,
} from './storage';

export { BackupError, checkBackupFile } from './backup-file';
export { biometricName, hasPasscode, unlock } from './lock';
export { getDelegatePublicKey, getPublicKey } from './public-key';
export {
  changeFaceId,
  faceIdOn,
  KeyUnavailableError,
  readToken,
  removeToken,
  saveToken,
  SigningCancelledError,
} from './storage';

export type KeyRef = { kind: 'main' } | { kind: 'delegate'; economy: string };
export const MAIN_KEY: KeyRef = { kind: 'main' };

/** Only a payload made by the core's builders can be signed: `Built` has no other source (frontend.md 3, rule 1). */
type Built = ReturnType<typeof payloads.transfer>;

/** Reads the key, signs and drops it, in one call. The phone asks for Face ID or the passcode here. */
export async function signWith(
  ref: KeyRef,
  built: Built,
  prompt: string,
): Promise<{ signature: string; key: string }> {
  const stored = await read(ref.kind === 'main' ? MAIN : delegateService(ref.economy), prompt);
  if (!stored) throw new KeyUnavailableError();
  const pair = importPkcs8(stored);
  const expected = ref.kind === 'main' ? getPublicKey() : getDelegatePublicKey(ref.economy);
  if (pair.publicKey !== expected) throw new KeyUnavailableError();
  return { signature: sign(built.payload, pair.privateKey), key: pair.publicKey };
}

export const hasMainKey = () => has(MAIN) && !!getPublicKey();

async function storeMain(pkcs8: string): Promise<string> {
  if (!(await hasPasscode()))
    throw new KeyUnavailableError('Set a passcode on this phone first. Your key is kept behind it.');
  const { publicKey } = importPkcs8(pkcs8);
  await save(MAIN, pkcs8);
  setSetting('public-key', publicKey);
  return publicKey;
}

/** Makes the one key for every economy. Refuses to replace an existing one. */
export async function createMainKey(): Promise<string> {
  if (hasMainKey()) throw new Error('This phone already has a key.');
  return storeMain(exportPkcs8(generateKeyPair().privateKey));
}

/** A bare PKCS#8 key, with or without its PEM lines. */
export async function importMainKey(text: string): Promise<string> {
  const clean = text.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/\s/g, '');
  let pkcs8: string;
  try {
    pkcs8 = exportPkcs8(importPkcs8(clean).privateKey);
  } catch {
    throw new Error("That isn't a P-256 private key in PKCS#8 form.");
  }
  return storeMain(pkcs8);
}

/* Delegate keys: one per economy, able to sign checkpoints and squashes only. */

/** Makes a delegate key but leaves it pending, so the current one keeps working until the server accepts the new one. */
export async function createDelegate(
  economy: string,
): Promise<{ publicKey: string; activate: () => Promise<void>; discard: () => void }> {
  const pair = generateKeyPair();
  const pending = delegateService(`${economy}.pending`);
  await save(pending, exportPkcs8(pair.privateKey));
  return {
    publicKey: pair.publicKey,
    activate: async () => {
      const pkcs8 = exportPkcs8(pair.privateKey);
      await save(delegateService(economy), pkcs8);
      setSetting(`delegate-key:${economy}`, pair.publicKey);
      await remove(pending);
      await updateBackup((c) => ({ ...c, delegates: { ...c.delegates, [economy]: pkcs8 } }));
    },
    discard: () => {
      void remove(pending);
    },
  };
}

export async function forgetDelegate(economy: string) {
  await remove(delegateService(economy));
  deleteSetting(`delegate-key:${economy}`);
}

/* Trade secrets. */

export type SecretInfo = { hashlock: string; secret: string; economy: string; lock: string };

/** Saves the secret and adds it to the backup. Run this before any lock is signed (frontend.md 8.2). */
export async function saveSecret(s: SecretInfo): Promise<{ backedUp: boolean }> {
  if (!formats.secret.test(s.secret) || hashlockOf(s.secret) !== s.hashlock)
    throw new Error('The secret does not match its hashlock');
  await save(secretService(s.hashlock), s.secret);
  const backedUp = await updateBackup((c) => ({
    ...c,
    secrets: [...c.secrets.filter((x) => x.hashlock !== s.hashlock), s],
  }));
  return { backedUp };
}

export async function readSecret(hashlock: string, prompt: string): Promise<string> {
  const secret = await read(secretService(hashlock), prompt);
  if (!secret || hashlockOf(secret) !== hashlock)
    throw new KeyUnavailableError("This trade's secret isn't on this phone. Restore it from your backup.");
  return secret;
}

export const hasSecret = (hashlock: string) => has(secretService(hashlock));
export const deleteSecret = (hashlock: string) => remove(secretService(hashlock));

/* The backup file. */

const backupName = () => `logos-backup-${isoDay(now())}.lgb`;
const localBackup = () => new File(Paths.document, 'current.lgb');
const packDerived = (d: DerivedKey) =>
  JSON.stringify({ key: toBase64(d.key), salt: toBase64(d.salt), N: d.N });

export type BackupState = {
  savedAt?: number;
  /** A key or secret was added since the file was last shared. */ stale: boolean;
};
export const backupState = (): BackupState => ({
  savedAt: Number(getSetting('backup-at')) || undefined,
  stale: getSetting('backup-stale') === 'yes',
});

/** Call when the share sheet closes with the file saved. */
export function markBackupSaved() {
  setSetting('backup-at', String(now()));
  setSetting('backup-stale', 'no');
}

/** The file to share: a dated copy of the current backup. */
export function backupFile(): { uri: string; name: string } | undefined {
  const current = localBackup();
  if (!current.exists) return undefined;
  const name = backupName();
  const out = new File(Paths.cache, name);
  if (out.exists) out.delete();
  out.writeSync(current.textSync());
  return { uri: out.uri, name };
}

/** Collects everything, encrypts it with the passphrase and keeps the encrypted file ready to share. */
export async function createBackup(passphrase: string) {
  const main = await read(MAIN, 'Back up your key');
  if (!main) throw new KeyUnavailableError();
  const delegates: Record<string, string> = {};
  for (const service of services('logos.key.delegate.')) {
    const economy = service.slice('logos.key.delegate.'.length);
    const value = formats.hash.test(economy) ? await read(service, 'Back up your delegate key') : undefined;
    if (value) delegates[economy] = value;
  }
  const secrets: SecretInfo[] = [];
  for (const t of listTrades().filter((x) => isOpen(x) && x.role === 'maker')) {
    const s = { hashlock: t.hashlock, economy: t.my_economy, lock: t.my_lock ?? '' };
    const secret = has(secretService(s.hashlock))
      ? await read(secretService(s.hashlock), 'Back up an open trade')
      : undefined;
    if (secret) secrets.push({ ...s, secret });
  }
  const derived = await deriveKey(passphrase, undefined, Number(getSetting('scrypt-n')) || SCRYPT_N);
  const contents: BackupContents = {
    main,
    delegates,
    secrets,
    contacts: listContacts().map(({ key, name }) => ({ key, name })),
    economies: listEconomies().map((e) => ({ id: e.id, server: e.home })),
    created: String(now()),
  };
  localBackup().writeSync(seal(contents, derived));
  await save(BACKUP, packDerived(derived));
  return backupFile();
}

/** Adds something to the existing backup without asking for the passphrase. False when there is no backup yet. */
async function updateBackup(change: (c: BackupContents) => BackupContents): Promise<boolean> {
  const file = localBackup();
  if (!file.exists || !has(BACKUP)) return false;
  const packed = await read(BACKUP, 'Update your backup');
  if (!packed) return false;
  const p = JSON.parse(packed) as { key: string; salt: string; N: number };
  const derived: DerivedKey = { key: fromBase64(p.key), salt: fromBase64(p.salt), N: p.N };
  const next = change(openWith(file.textSync(), derived.key));
  file.writeSync(
    seal(
      { ...next, contacts: listContacts().map(({ key, name }) => ({ key, name })), created: String(now()) },
      derived,
    ),
  );
  setSetting('backup-stale', 'yes');
  return true;
}

export type Restored = {
  publicKey: string;
  delegates: string[];
  secrets: Omit<SecretInfo, 'secret'>[];
  contacts: number;
  economies: { id: string; server: string }[];
};

/** Opens a backup and puts everything in it into secure storage. Nothing is saved if it doesn't open. */
export async function restoreBackup(text: string, passphrase: string): Promise<Restored> {
  const { contents, derived } = await open(text, passphrase);
  const publicKey = await storeMain(contents.main);
  for (const [economy, pkcs8] of Object.entries(contents.delegates)) {
    await save(delegateService(economy), pkcs8);
    setSetting(`delegate-key:${economy}`, importPkcs8(pkcs8).publicKey);
  }
  const secrets = contents.secrets.filter((s) => hashlockOf(s.secret) === s.hashlock);
  for (const s of secrets) await save(secretService(s.hashlock), s.secret);
  for (const c of contents.contacts) saveContact(c.key, c.name);
  localBackup().writeSync(text);
  await save(BACKUP, packDerived(derived));
  setSetting('backup-at', contents.created);
  setSetting('backup-stale', 'no');
  return {
    publicKey,
    delegates: Object.keys(contents.delegates),
    contacts: contents.contacts.length,
    economies: contents.economies,
    secrets: secrets.map(({ hashlock, economy, lock }) => ({ hashlock, economy, lock })),
  };
}
