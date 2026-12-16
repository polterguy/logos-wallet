import { create } from 'zustand';

export type ToastTone = 'ok' | 'info' | 'warn' | 'err';
type Toast = { id: number; text: string; tone: ToastTone };
type ToastStore = {
  toast: Toast | null;
  show: (text: string, tone?: ToastTone) => void;
  hide: (id: number) => void;
};

let next = 1;
/** One toast at a time; a new one replaces the current one. */
export const useToast = create<ToastStore>((set, get) => ({
  toast: null,
  show: (text, tone = 'ok') => set({ toast: { id: next++, text, tone } }),
  hide: (id) => {
    if (get().toast?.id === id) set({ toast: null });
  },
}));
