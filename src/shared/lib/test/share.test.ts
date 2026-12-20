import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import { files, picker } from '@/test/mocks/file-system';
import { saveFile } from '../share';

jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined) }));

describe('saveFile on Android', () => {
  beforeEach(() => {
    Platform.OS = 'android';
    new File('file:///cache/backup.lgb').write('encrypted');
  });

  it('is not a backup when the picker was closed', async () => {
    picker.folder = undefined;
    expect(await saveFile('file:///cache/backup.lgb', 'backup.lgb')).toBe(false);
  });

  it('is a backup once the copy reads back the same', async () => {
    picker.folder = 'content://downloads';
    expect(await saveFile('file:///cache/backup.lgb', 'backup.lgb')).toBe(true);
    expect(files.get('content://downloads/backup.lgb')).toBe('encrypted');
  });
});
