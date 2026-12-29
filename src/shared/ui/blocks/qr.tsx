import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef } from 'react';
import { Linking, Modal, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionButton, IconButton } from './action-button';
import { AppIcon } from './app-icon';
import { EmptyState } from './feedback';
import { useToast } from '@/shared/stores/toast';
import { Text } from '@/shared/ui/text';
import { palettes } from '@/shared/ui/theme';

/** Always dark on light, whatever the theme: many scanners can't read the reverse. */
export function Qr({ value, size = 220, label }: Readonly<{ value: string; size?: number; label: string }>) {
  return (
    <View
      className="self-center rounded-card bg-qr p-4"
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
    >
      <QRCode value={value} size={size} color={palettes.dark.bg} backgroundColor="transparent" ecl="M" />
    </View>
  );
}

/**
 * A full-screen scanner. `onScan` returns false to keep looking, after a toast that says why.
 * The toast host is behind this modal, so the scanner shows the toast's words itself.
 */
export function QrScanner({
  open,
  title,
  onClose,
  onScan,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onScan: (text: string) => boolean;
}) {
  const [permission, ask] = useCameraPermissions();
  const handled = useRef('');
  const toast = useToast((s) => s.toast);
  return (
    <Modal
      visible={open}
      animationType="slide"
      onRequestClose={onClose}
      onShow={() => void (handled.current = '')}
    >
      <View className="flex-1 bg-bg">
        {permission?.granted ? (
          <CameraView
            style={{ flex: 1 }}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => {
              if (handled.current === data) return;
              handled.current = data;
              if (onScan(data)) return onClose();
              // Still pointing at it when the message is gone: say it again.
              setTimeout(() => {
                if (handled.current === data) handled.current = '';
              }, 3000);
            }}
          />
        ) : (
          <View className="flex-1 justify-center">
            <EmptyState
              icon="scan"
              title="Let the app use the camera"
              action={
                <ActionButton
                  label={permission?.canAskAgain === false ? 'Open settings' : 'Allow the camera'}
                  onPress={() => void (permission?.canAskAgain === false ? Linking.openSettings() : ask())}
                />
              }
            >
              It only looks for codes. No pictures are saved or sent.
            </EmptyState>
          </View>
        )}
        <SafeAreaView edges={['top']} className="absolute inset-x-0 top-0">
          <View className="m-4 flex-row items-center gap-3 rounded-card bg-sheet p-2 pr-4">
            <IconButton icon="x" label="Close the scanner" onPress={onClose} />
            <Text variant="heading" className="shrink">
              {title}
            </Text>
          </View>
          {toast ? (
            <View
              className="mx-4 flex-row items-center gap-3 rounded-card bg-sheet p-4"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              <AppIcon
                name={toast.tone === 'err' ? 'x' : 'info'}
                color={toast.tone === 'err' ? 'danger' : 'info'}
              />
              <Text variant="strong" className="shrink">
                {toast.text}
              </Text>
            </View>
          ) : null}
        </SafeAreaView>
      </View>
    </Modal>
  );
}
