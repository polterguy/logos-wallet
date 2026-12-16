import { create, isAxiosError } from 'axios';
import { z } from 'zod';
import { isServerUrl } from '@/core';
import { hostOf } from '@/shared/lib/format';
import { LogosError } from './errors';

/** Signs in to Magic on the economy's own server (frontend.md 10.4). The ticket can't move money: nothing but a key can. */
export async function magicSignIn(server: string, username: string, password: string): Promise<string> {
  if (!isServerUrl(server)) throw new Error('Enter the https address of your server');
  try {
    const r = await create({ timeout: 15_000 }).get<unknown>(
      `https://${hostOf(server)}/magic/system/auth/authenticate`,
      { params: { username, password } },
    );
    return z.object({ ticket: z.string().min(1) }).parse(r.data).ticket;
  } catch (e) {
    // Never pass the request on: its address holds the password.
    if (isAxiosError(e) && e.response)
      throw new LogosError(
        'unauthorized',
        [401, 403, 404].includes(e.response.status)
          ? 'Wrong username or password.'
          : `${hostOf(server)} refused the sign-in.`,
        '',
        e.response.status,
      );
    throw new LogosError('network', `${hostOf(server)} didn't answer.`);
  }
}
