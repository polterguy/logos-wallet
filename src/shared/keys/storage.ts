import * as Keychain from 'react-native-keychain';
import { getSetting, setSetting } from '@/shared/db/settings';

/** Secure storage: one Keychain or Keystore item per service (frontend.md 5.1). Nothing outside this folder imports it. */
export const MAIN = 'logos.key.main';
export const BACKUP = 'logos.backup';
export const OPERATOR = 'logos.operator';
export const delegateService = (economy: string) => `logos.key.delegate.${economy}`;
export const secretService = (hashlock: string) => `logos.secret.${hashlock}`;

export class SigningCancelledError extends Error {
  constructor() {
    super('You cancelled, so nothing was signed.');
    this.name = 'SigningCancelledError';
  }
}
export class KeyUnavailableError extends Error {
  constructor(message = "The key on this phone can't be read. Restore it from your backup.") {
    super(message);
    this.name = 'KeyUnavailableError';
  }
}

/** Which items exist, so a Face ID change can re-save them all. Service names only: they are not secret. */
const items = (): string[] => {
  try {
    return JSON.parse(getSetting('secure-items') ?? '[]') as string[];
  } catch {
    return [];
  }
};
const track = (list: string[]) => setSetting('secure-items', JSON.stringify([...new Set(list)]));

export const faceIdOn = () => getSetting('face-id') !== 'off';

const accessControl = (faceId: boolean) =>
  // Never a "current set" rule: the phone deletes those items when a finger or face is added.
  faceId ? Keychain.ACCESS_CONTROL.BIOMETRY_ANY_OR_DEVICE_PASSCODE : Keychain.ACCESS_CONTROL.DEVICE_PASSCODE;

export async function save(service: string, value: string, faceId = faceIdOn()) {
  const saved = await Keychain.setGenericPassword('logos', value, {
    service,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    accessControl: accessControl(faceId),
    authenticationPrompt: { title: 'Save to secure storage', cancel: 'Cancel' },
  }).catch((e: unknown) => {
    throw translate(e);
  });
  if (!saved)
    throw new KeyUnavailableError("This phone's secure storage refused to save. Nothing was changed.");
  track([...items(), service]);
}

export async function read(service: string, prompt: string): Promise<string | undefined> {
  const found = await Keychain.getGenericPassword({
    service,
    authenticationPrompt: { title: prompt, cancel: 'Cancel' },
  }).catch((e: unknown) => {
    throw translate(e);
  });
  return found ? found.password : undefined;
}

export async function remove(service: string) {
  await Keychain.resetGenericPassword({ service });
  track(items().filter((s) => s !== service));
}

export const has = (service: string) => items().includes(service);
export const services = (prefix: string) => items().filter((s) => s.startsWith(prefix));

/** Reads every item once under the old rule and saves it under the new one. Stops, changed nothing, if a read fails. */
export async function changeFaceId(on: boolean) {
  const values: [string, string][] = [];
  for (const service of items()) {
    const value = await read(service, 'Confirm the change');
    if (value !== undefined) values.push([service, value]);
  }
  for (const [service, value] of values) await save(service, value, on);
  setSetting('face-id', on ? 'on' : 'off');
}

/** The operator's login token. It can't move money, so reading it asks for nothing. */
export const saveToken = (value: string) =>
  Keychain.setGenericPassword('operator', value, {
    service: OPERATOR,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
export const readToken = async () => {
  const t = await Keychain.getGenericPassword({ service: OPERATOR });
  return t ? t.password : undefined;
};
export const removeToken = () => Keychain.resetGenericPassword({ service: OPERATOR });

function translate(e: unknown): Error {
  const code = String((e as { code?: unknown } | null)?.code ?? '');
  const message = e instanceof Error ? e.message : '';
  if (code.includes('CANCEL') || /cancel/i.test(message)) return new SigningCancelledError();
  if (code.includes('PASSCODE_NOT_SET'))
    return new KeyUnavailableError('Set a passcode on this phone first. Your key is kept behind it.');
  if (code.includes('LOCKOUT'))
    return new KeyUnavailableError('Too many tries. Unlock your phone with its passcode, then try again.');
  return new KeyUnavailableError();
}
