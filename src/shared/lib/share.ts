import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';

/** Opens the share sheet with a file. False when the person closed it without choosing anything (iOS can tell). */
export async function shareFile(uri: string, title: string): Promise<boolean> {
  if (Platform.OS === 'ios')
    return (await Share.share({ url: uri }, { subject: title })).action !== Share.dismissedAction;
  await Sharing.shareAsync(uri, { dialogTitle: title, mimeType: 'application/octet-stream' });
  return true;
}

export async function shareText(message: string, title?: string): Promise<boolean> {
  return (await Share.share({ message, title })).action !== Share.dismissedAction;
}
