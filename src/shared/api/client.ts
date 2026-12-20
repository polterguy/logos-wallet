import { create, isAxiosError, type AxiosInstance } from 'axios';
import { parse } from 'lossless-json';
import { isServerUrl } from '@/core';
import { noteServerClock } from '@/shared/lib/time';
import { BlockedEconomyError, NotHomeError, toLogosError } from './errors';

/** Numbers stay exact by becoming strings before anything else sees them (frontend.md 4.3). */
export const parseResponse = (text: unknown): unknown => {
  if (typeof text !== 'string') return text;
  if (!text.trim()) return undefined;
  try {
    return parse(text, undefined, { parseNumber: (n) => n });
  } catch {
    return text;
  }
};

export type Params = Record<string, string | number | undefined>;
export type Client = {
  baseUrl: string;
  get: (path: string, params?: Params, token?: string) => Promise<unknown>;
  /** For list endpoints: an empty body means an empty list. */
  list: (path: string, params?: Params) => Promise<unknown>;
  /** The body exactly as sent, for files that are kept: archives and backups. */
  text: (path: string, params?: Params, token?: string) => Promise<string>;
  /** Never retried: the person decides. */
  post: (path: string, body: Record<string, unknown>, token?: string) => Promise<unknown>;
};

const clients = new Map<string, Client>();
const auth = (token?: string) => (token ? { Authorization: `Bearer ${token}` } : undefined);

export function clientFor(baseUrl: string): Client {
  const known = clients.get(baseUrl);
  if (known) return known;
  if (!isServerUrl(baseUrl)) throw new Error(`${baseUrl} is not a LOGOS server address`);
  const http: AxiosInstance = create({
    baseURL: baseUrl,
    timeout: 15_000,
    responseType: 'text',
    transformResponse: [parseResponse],
  });
  // Every answer, refusals too, says what time the server thinks it is.
  http.interceptors.response.use(
    (r) => {
      noteServerClock(baseUrl, r.headers.date);
      return r;
    },
    (e: unknown) => {
      if (isAxiosError(e) && e.response) noteServerClock(baseUrl, e.response.headers.date);
      return Promise.reject(e instanceof Error ? e : new Error(String(e)));
    },
  );

  const get: Client['get'] = async (path, params, token) => {
    const once = () => http.get(`/${path}`, { params, headers: auth(token) }).then((r) => r.data as unknown);
    try {
      return await once();
    } catch (e) {
      if (!isAxiosError(e) || (e.code !== 'ECONNABORTED' && e.code !== 'ETIMEDOUT'))
        throw toLogosError(e, baseUrl);
      return once().catch((again: unknown) => {
        throw toLogosError(again, baseUrl);
      });
    }
  };
  const client: Client = {
    baseUrl,
    get,
    list: async (path, params) => (await get(path, params)) ?? [],
    text: (path, params, token) =>
      http
        .get<string>(`/${path}`, {
          params,
          headers: auth(token),
          timeout: 120_000,
          transformResponse: [(t: unknown) => t],
        })
        .then((r) => r.data)
        .catch((e: unknown) => {
          throw toLogosError(e, baseUrl);
        }),
    post: (path, body, token) =>
      http
        .post(`/${path}`, body, { headers: auth(token) })
        .then((r) => r.data as unknown)
        .catch((e: unknown) => {
          throw toLogosError(e, baseUrl);
        }),
  };
  clients.set(baseUrl, client);
  return client;
}

export type Home = { name: string; home: string; status: 'ok' | 'unsupported' | 'alert' };

/** The only way to write to an economy: refused unless the server is its home and its ledger checks out. */
export async function write(
  economy: Home,
  path: string,
  body: Record<string, string>,
  baseUrl = economy.home,
): Promise<unknown> {
  if (baseUrl !== economy.home) throw new NotHomeError(economy.name);
  if (economy.status !== 'ok') throw new BlockedEconomyError(economy.name, economy.status === 'unsupported');
  return clientFor(baseUrl).post(path, body);
}
