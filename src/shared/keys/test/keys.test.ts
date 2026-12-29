import { scrypt } from '@noble/hashes/scrypt';
import { createSecret, exportPkcs8, generateKeyPair, payloads, verify } from '@/core';
import { listContacts, saveContact } from '@/shared/db/contacts';
import { putEconomy } from '@/shared/db/economies';
import { getSetting, setSetting } from '@/shared/db/settings';
import { files } from '@/test/mocks/file-system';
import * as keychain from '@/test/mocks/keychain';
import {
  backupState,
  changeFaceId,
  createBackup,
  createDelegate,
  createMainKey,
  getPublicKey,
  importMainKey,
  MAIN_KEY,
  readSecret,
  restoreBackup,
  saveSecret,
  SigningCancelledError,
  signWith,
} from '..';
import { deriveKey, open, openWith, seal, type BackupContents } from '../backup-file';

const ECONOMY = 'a'.repeat(64);
const PASS = 'correct horse battery';
const built = () => payloads.walletCreate(ECONOMY, getPublicKey()!);
beforeEach(() => setSetting('scrypt-n', '16384'));

it('makes one key, signs with it behind a prompt, and never returns it', async () => {
  const key = await createMainKey();
  expect(getPublicKey()).toBe(key);
  const r = await signWith(MAIN_KEY, built(), 'Register');
  expect(verify(built().payload, r.signature, key)).toBe(true);
  expect(Object.keys(r)).toEqual(['signature', 'key']);
  expect(keychain.prompts).toEqual(['Register']);
  expect(keychain.items.get('logos.key.main')).toMatchObject({
    accessControl: 'BiometryAnyOrDevicePasscode',
    accessible: 'AccessibleWhenUnlockedThisDeviceOnly',
  });
  await expect(createMainKey()).rejects.toThrow(/already/);
});

it('keeps private keys and secrets out of the database', async () => {
  await createMainKey();
  const s = createSecret();
  await saveSecret({ ...s, economy: ECONOMY, lock: 'b'.repeat(64) });
  expect(getSetting('secure-items')).not.toContain(s.secret);
  expect(JSON.stringify([...files.values()])).not.toContain(s.secret);
});

it('turns a cancelled prompt into a quiet, typed error', async () => {
  await createMainKey();
  keychain.getGenericPassword.mockRejectedValueOnce(
    Object.assign(new Error('x'), { code: 'E_AUTH_CANCELED' }),
  );
  await expect(signWith(MAIN_KEY, built(), '')).rejects.toThrow(SigningCancelledError);
});

it('re-saves every item when Face ID is turned off', async () => {
  await createMainKey();
  const s = createSecret();
  await saveSecret({ ...s, economy: ECONOMY, lock: '' });
  await changeFaceId(false);
  for (const i of keychain.items.values()) expect(i.accessControl).toBe('DevicePasscode');
  expect(await readSecret(s.hashlock, '')).toBe(s.secret);
});

it('imports a PKCS#8 key with its PEM lines, and refuses anything else', async () => {
  const pair = generateKeyPair();
  const b64 = exportPkcs8(pair.privateKey);
  await expect(importMainKey('hello')).rejects.toThrow(/PKCS#8/);
  expect(
    await importMainKey(
      `-----BEGIN PRIVATE KEY-----\n${b64.slice(0, 64)}\n${b64.slice(64)}\n-----END PRIVATE KEY-----\n`,
    ),
  ).toBe(pair.publicKey);
});

it('a backup brings back the key, delegates, secrets, contacts and economies', async () => {
  const key = await createMainKey();
  const delegate = await createDelegate(ECONOMY);
  await delegate.activate();
  const friend = generateKeyPair().publicKey;
  saveContact(friend, 'Bob');
  const server = 'https://a.example.com/v1';
  putEconomy({
    id: ECONOMY,
    name: 'A',
    currency: 'A',
    symbol: 'A',
    precision: 2,
    genesis: '',
    home: server,
    added_at: 1,
    head_seq: '0',
    head_hash: '',
    state_hash: '',
    verified_at: 1,
    status: 'ok',
    snapshot: '',
    trusted_from: 'genesis',
    alert: null,
  });
  await createBackup(PASS);
  const s = createSecret();
  const lock = 'c'.repeat(64);
  expect(await saveSecret({ ...s, economy: ECONOMY, lock })).toEqual({ backedUp: true });
  expect(backupState().stale).toBe(true);
  const file = files.get('file:///document/current.lgb')!;
  expect(file).not.toContain(s.secret);

  keychain.items.clear();
  for (const k of ['public-key', 'secure-items', `delegate-key:${ECONOMY}`]) setSetting(k, '');
  await expect(restoreBackup(file, 'not the passphrase')).rejects.toThrow(/doesn't open/);
  expect(keychain.items.size).toBe(0);
  const r = await restoreBackup(file, PASS);
  expect(r).toEqual({
    publicKey: key,
    delegates: [ECONOMY],
    secrets: [{ hashlock: s.hashlock, economy: ECONOMY, lock }],
    contacts: 1,
    economies: [{ id: ECONOMY, server }],
  });
  expect(await readSecret(s.hashlock, '')).toBe(s.secret);
  expect((await signWith({ kind: 'delegate', economy: ECONOMY }, built(), '')).key).toBe(delegate.publicKey);
  expect(listContacts()).toHaveLength(1);
});

it('writes the documented file format, with a new nonce each time, and refuses a changed file', async () => {
  const contents: BackupContents = {
    main: exportPkcs8(generateKeyPair().privateKey),
    delegates: {},
    secrets: [],
    contacts: [],
    economies: [],
    created: '1',
  };
  const derived = await deriveKey(PASS, undefined, 16384);
  const [a, b] = [seal(contents, derived), seal(contents, derived)].map((t) => JSON.parse(t));
  expect(a).toMatchObject({
    format: 'logos-wallet-backup/1',
    kdf: { name: 'scrypt', N: 16384, r: 8, p: 1 },
    cipher: { name: 'aes-256-gcm' },
  });
  expect(a.cipher.nonce).not.toBe(b.cipher.nonce);
  expect((await open(JSON.stringify(a), PASS)).contents).toEqual(contents);
  const changed = `${a.data[0] === 'A' ? 'B' : 'A'}${a.data.slice(1)}`;
  expect(() => openWith(JSON.stringify({ ...a, data: changed }), derived.key)).toThrow(/doesn't open/);
  expect(() => openWith('{}', derived.key)).toThrow(/isn't a Logos/);
});

it('derives the same key as noble’s scrypt', async () => {
  const salt = new Uint8Array(16).fill(7);
  const { key } = await deriveKey(PASS, salt, 16384);
  expect([...key]).toEqual([...scrypt(PASS, salt, { N: 16384, r: 8, p: 1, dkLen: 32 })]);
});
