import { act, render, screen } from '@testing-library/react-native';
import { useToast } from '@/shared/stores/toast';
import { QrScanner } from '../blocks/qr';

let mockScan: (e: { data: string }) => void;
jest.mock('expo-camera', () => ({
  CameraView: (p: { onBarcodeScanned: typeof mockScan }) => {
    mockScan = p.onBarcodeScanned;
    return null;
  },
  useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()],
}));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('a refused code says why on the scanner, and again if the person keeps pointing at it', async () => {
  const onClose = jest.fn();
  const onScan = jest.fn((text: string) => {
    if (text === 'good') return true;
    useToast.getState().show("That isn't an economy's code", 'err');
    return false;
  });
  await render(<QrScanner open title="Scan an economy" onClose={onClose} onScan={onScan} />);

  await act(async () => mockScan({ data: 'bad' }));
  expect(screen.getByText("That isn't an economy's code")).toBeTruthy();
  await act(async () => mockScan({ data: 'bad' }));
  expect(onScan).toHaveBeenCalledTimes(1);

  await act(async () => jest.advanceTimersByTime(3000));
  await act(async () => mockScan({ data: 'bad' }));
  expect(onScan).toHaveBeenCalledTimes(2);
  expect(onClose).not.toHaveBeenCalled();

  await act(async () => mockScan({ data: 'good' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});
