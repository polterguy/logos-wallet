import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  backupFile,
  biometricName,
  changeFaceId,
  checkBackupFile,
  createBackup,
  createMainKey,
  getPublicKey,
  hasMainKey,
  importMainKey,
  markBackupSaved,
  restoreBackup,
} from '@/shared/keys';
import { earn } from '@/shared/lib/progress';
import { shareFile } from '@/shared/lib/share';
import { finishRestore, rememberRestored } from '@/shared/sync';

export const useBiometricName = () =>
  useQuery({ queryKey: ['onboarding', 'biometric'], queryFn: biometricName, staleTime: Infinity }).data ??
  'Face ID';

/** Makes the key when the screen opens. Coming back to the screen shows the same key. */
export const useCreatedKey = () =>
  useQuery({
    queryKey: ['onboarding', 'key'],
    queryFn: async () => (hasMainKey() ? (getPublicKey() as string) : createMainKey()),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });

export const useFaceIdSwitch = () => useMutation({ mutationFn: changeFaceId });

export const useSaveBackup = () =>
  useMutation({
    mutationFn: async (passphrase: string) => {
      const file = await createBackup(passphrase);
      if (!file || !(await shareFile(file.uri, file.name))) return { saved: false, xp: 0 };
      markBackupSaved();
      return { saved: true, xp: earn('backed-up') };
    },
  });

export const shareCurrentBackup = async () => {
  const file = backupFile();
  if (!file || !(await shareFile(file.uri, file.name))) return false;
  markBackupSaved();
  return true;
};

export type PickedFile = { name: string; size: number; text: string };
export const usePickBackup = () =>
  useMutation({
    mutationFn: async (): Promise<PickedFile | undefined> => {
      // .lgb has no registered type, so the picker shows every file and the content is checked instead.
      const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (r.canceled) return undefined;
      const [picked] = r.assets;
      if ((picked.size ?? 0) > 5_000_000) throw new Error("This file isn't a Logos Wallet backup.");
      const file = new File(picked.uri);
      const text = file.textSync();
      file.delete();
      checkBackupFile(text);
      return { name: picked.name, size: picked.size ?? text.length, text };
    },
  });

export const useRestore = (onEach: (done: number, total: number) => void) =>
  useMutation({
    mutationFn: async (v: { text: string; passphrase: string }) => {
      const restored = await restoreBackup(v.text, v.passphrase);
      rememberRestored(restored.economies, restored.secrets);
      return { ...restored, joined: await finishRestore(onEach) };
    },
  });

export const useImportKey = () => useMutation({ mutationFn: importMainKey });
