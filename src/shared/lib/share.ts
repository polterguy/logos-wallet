import { requireNativeModule } from 'expo';
import { Directory, File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';

// modules/share-sheet, iOS only. React Native's Share can stay silent there, and leave a screen waiting for ever.
type ShareSheet = {
  share(message: string | null, url: string | null, subject: string | null): Promise<boolean>;
};
const sheet = () => requireNativeModule<ShareSheet>('ShareSheet');

/**
 * Opens the share sheet with a file. False when it closed without the file being shared or saved, which only iOS can
 * tell: on Android true means the sheet opened, not that anything was kept. Never use it there as proof of a backup.
 */
export async function shareFile(uri: string, title: string): Promise<boolean> {
  if (Platform.OS === 'ios') return sheet().share(null, uri, title);
  await Sharing.shareAsync(uri, { dialogTitle: title, mimeType: 'application/octet-stream' });
  return true;
}

/**
 * Keeps a copy of a file somewhere the person chooses, for a backup. True only when the copy is there: Android saves
 * through the folder picker and reads the copy back, because its share sheet can't say whether anything was saved.
 */
export async function saveFile(uri: string, name: string): Promise<boolean> {
  if (Platform.OS === 'ios') return shareFile(uri, name);
  const text = new File(uri).textSync();
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch {
    // Closing the picker rejects. Nothing was saved, and the caller says so.
    return false;
  }
  const copy = folder.createFile(name, 'application/octet-stream');
  copy.writeSync(text);
  return (await copy.text()) === text;
}

export async function shareText(message: string, title?: string): Promise<boolean> {
  if (Platform.OS === 'ios') return sheet().share(message, null, title ?? null);
  return (await Share.share({ message, title })).action !== Share.dismissedAction;
}
