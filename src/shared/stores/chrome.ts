import { create } from 'zustand';

/** What the focused screen tells the floating tab bar: which backdrop to bend, and whether to show. */
type Chrome = {
  backdropId: string | undefined;
  tabBar: boolean;
  set: (c: Partial<Pick<Chrome, 'backdropId' | 'tabBar'>>) => void;
};

export const useChrome = create<Chrome>((set) => ({
  backdropId: undefined,
  tabBar: true,
  set: (c) => set(c),
}));
