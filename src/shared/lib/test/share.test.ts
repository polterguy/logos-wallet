import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';
import { files, picker } from '@/test/mocks/file-system';
import { saveFile, shareFile, shareText } from '../share';

const mockShare = jest.fn();
jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  requireNativeModule: (name: string) => (name === 'ShareSheet' ? { share: mockShare } : undefined),
}));

const on = (os: 'ios' | 'android') => jest.replaceProperty(Platform, 'OS', os);
afterEach(() => {
  jest.restoreAllMocks();
  mockShare.mockReset();
});

describe('sharing on iOS', () => {
  beforeEach(() => void on('ios'));

  it.each([true, false])('passes on whether the file was saved: %s', async (saved) => {
    mockShare.mockResolvedValue(saved);
    expect(await shareFile('file:///backup.lgb', 'Backup')).toBe(saved);
    expect(mockShare).toHaveBeenCalledWith(null, 'file:///backup.lgb', 'Backup');
  });

  it('shares text, with or without a title', async () => {
    mockShare.mockResolvedValue(false);
    expect(await shareText('a link')).toBe(false);
    expect(mockShare).toHaveBeenLastCalledWith('a link', null, null);
    await shareText('a link', 'A trade');
    expect(mockShare).toHaveBeenLastCalledWith('a link', null, 'A trade');
  });

  it('never calls a failed share a saved file', async () => {
    mockShare.mockRejectedValue(new Error('disk full'));
    await expect(shareFile('file:///backup.lgb', 'Backup')).rejects.toThrow('disk full');
  });
});

it('keeps the normal share sheets on Android', async () => {
  on('android');
  const share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: Share.dismissedAction, activityType: undefined });
  expect(await shareFile('file:///backup.lgb', 'Backup')).toBe(true);
  expect(Sharing.shareAsync).toHaveBeenCalled();
  expect(await shareText('a link')).toBe(false);
  expect(share).toHaveBeenCalled();
  expect(mockShare).not.toHaveBeenCalled();
});

describe('saving a backup on Android', () => {
  beforeEach(() => {
    on('android');
    new File('file:///cache/backup.lgb').writeSync('encrypted');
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
