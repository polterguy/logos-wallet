import { isAxiosError } from 'axios';
import { hostOf } from '@/shared/lib/format';

export type ErrorKind =
  | 'bad-request'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'rate-limit'
  | 'unauthorized'
  | 'server'
  | 'network'
  | 'response';

/** Every failed request, in words for people (frontend.md 4.2). `detail` is what the server itself said. */
export class LogosError extends Error {
  constructor(
    public readonly kind: ErrorKind,
    message: string,
    public readonly detail = '',
    public readonly status = 0,
  ) {
    super(message);
    this.name = 'LogosError';
  }
  /** The server certainly refused it. After a network error, nobody knows whether a write landed. */
  get refused() {
    return this.status >= 400 && this.status < 500;
  }
}

export class NotHomeError extends Error {
  constructor(name: string) {
    super(`This server isn't the home of ${name}, so nothing was sent.`);
    this.name = 'NotHomeError';
  }
}

/** The ledger didn't check out, or can't be read by this version. Nothing is written to it. */
export class BlockedEconomyError extends Error {
  constructor(name: string, unsupported: boolean) {
    super(
      unsupported
        ? `${name} uses something newer than this app. Update the app first.`
        : `${name}'s ledger failed a check, so the app won't send to it.`,
    );
    this.name = 'BlockedEconomyError';
  }
}

export class OfflineError extends LogosError {
  constructor() {
    super('network', "You're offline. Try again when you have a connection.");
    this.name = 'OfflineError';
  }
}

const serverMessage = (data: unknown): string => {
  if (typeof data === 'string' && data.startsWith('{')) {
    try {
      return serverMessage(JSON.parse(data));
    } catch {
      return '';
    }
  }
  if (data && typeof data === 'object' && typeof (data as { message?: unknown }).message === 'string')
    return (data as { message: string }).message;
  return '';
};

export function toLogosError(error: unknown, baseUrl: string): Error {
  if (!isAxiosError(error)) return error instanceof Error ? error : new Error(String(error));
  const host = hostOf(baseUrl);
  const status = error.response?.status;
  if (!status) return new LogosError('network', `${host} didn't answer.`, error.code ?? '');
  const detail = serverMessage(error.response?.data);
  switch (status) {
    case 400:
      return new LogosError(
        'bad-request',
        `The server refused this: ${detail || 'bad input'}`,
        detail,
        status,
      );
    case 401:
      return new LogosError('unauthorized', 'Sign in to Magic again.', detail, status);
    case 403:
      return new LogosError('forbidden', detail || 'Only elders can vote here.', detail, status);
    case 404:
      return new LogosError('not-found', detail || `${host} doesn't know that.`, detail, status);
    case 409:
      return new LogosError('conflict', conflictReason(detail), detail, status);
    case 429:
      return new LogosError(
        'rate-limit',
        `Too many requests to ${host}. Try again in a minute.`,
        detail,
        status,
      );
    default:
      return new LogosError(
        status >= 520 ? 'network' : 'server',
        `${host} had a problem. Try again in a moment.`,
        detail,
        status,
      );
  }
}

/** Why a 409 happened, in plain words. The raw message stays in `detail`. */
export function conflictReason(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('nonce'))
    return 'Another transfer from this wallet landed first, so this one used an old number.';
  if (m.includes('moved')) return 'This economy moved to another server.';
  if (m.includes('replica')) return 'This server is only a copy, and takes no transfers.';
  if (m.includes('insufficient') || m.includes('balance')) return "There isn't enough in this wallet.";
  if (m.includes('already') || m.includes('exists')) return message.endsWith('.') ? message : `${message}.`;
  return message ? `${message}.`.replace(/\.\.$/, '.') : 'The server refused this because something changed.';
}

export const isWrongNonce = (e: unknown) =>
  e instanceof LogosError && e.kind === 'conflict' && /nonce/i.test(e.detail);

/** The words for an error toast. */
export const errorText = (e: unknown) =>
  e instanceof Error && e.message ? e.message : 'Something went wrong. Try again.';
