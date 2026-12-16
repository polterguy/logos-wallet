import { queryClient } from '@/shared/api/query-client';
import { database } from './database';

export type ArchiveRow = {
  economy: string;
  checkpoint: string;
  from_seq: string;
  to_seq: string;
  file_uri: string;
  verified_at: number;
};

export const listArchives = (economy: string) =>
  database().getAllSync<ArchiveRow>(
    'select * from archives where economy = ? order by cast(to_seq as integer) desc',
    [economy],
  );
export const getArchive = (economy: string, checkpoint: string) =>
  database().getFirstSync<ArchiveRow>('select * from archives where economy = ? and checkpoint = ?', [
    economy,
    checkpoint,
  ]) ?? undefined;

export function saveArchive(a: ArchiveRow) {
  database().runSync(
    'insert or replace into archives (economy, checkpoint, from_seq, to_seq, file_uri, verified_at) values (?, ?, ?, ?, ?, ?)',
    [a.economy, a.checkpoint, a.from_seq, a.to_seq, a.file_uri, a.verified_at],
  );
  void queryClient.invalidateQueries({ queryKey: ['db', 'archives'] });
}
