import { queryClient } from '@/shared/api/query-client';
import { now } from '@/shared/lib/time';
import { database } from './database';

export type Contact = { key: string; name: string; created: number };

export const listContacts = () =>
  database().getAllSync<Contact>('select * from contacts order by name collate nocase');

export function saveContact(key: string, name: string) {
  database().runSync(
    'insert into contacts (key, name, created) values (?, ?, ?) on conflict (key) do update set name = excluded.name',
    [key, name.trim(), now()],
  );
  void queryClient.invalidateQueries({ queryKey: ['db', 'contacts'] });
}

export function deleteContact(key: string) {
  database().runSync('delete from contacts where key = ?', [key]);
  void queryClient.invalidateQueries({ queryKey: ['db', 'contacts'] });
}
