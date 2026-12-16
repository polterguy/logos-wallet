import { database } from './database';

export const getSetting = (key: string) =>
  database().getFirstSync<{ value: string }>('select value from settings where key = ?', [key])?.value ||
  undefined;

export const setSetting = (key: string, value: string) =>
  void database().runSync(
    'insert into settings (key, value) values (?, ?) on conflict (key) do update set value = excluded.value',
    [key, value],
  );

export const deleteSetting = (key: string) =>
  void database().runSync('delete from settings where key = ?', [key]);
