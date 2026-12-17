import { requireNativeModule } from 'expo';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';

// modules/share-sheet, iOS only. React Native's Share can stay silent there, and leave a screen waiting for ever.
type ShareSheet = {
  share(message: string | null, url: string | null, subject: string | null): Promise<boolean>;
};
const sheet = () => requireNativeModule<ShareSheet>('ShareSheet');

/** Opens the share sheet with a file. False when it closed without the file being shared or saved (iOS can tell). */
export async function shareFile(uri: string, title: string): Promise<boolean> {
  if (Platform.OS === 'ios') return sheet().share(null, uri, title);
  await Sharing.shareAsync(uri, { dialogTitle: title, mimeType: 'application/octet-stream' });
  return true;
}

export async function shareText(message: string, title?: string): Promise<boolean> {
  if (Platform.OS === 'ios') return sheet().share(message, null, title ?? null);
  return (await Share.share({ message, title })).action !== Share.dismissedAction;
}
