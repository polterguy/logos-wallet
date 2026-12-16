import { create } from 'zustand';
import { getSetting, setSetting } from '@/shared/db/settings';

type EconomyStore = { selected: string | null; hydrate: () => void; select: (id: string | null) => void };

export const useEconomyStore = create<EconomyStore>((set) => ({
  selected: null,
  hydrate: () => set({ selected: getSetting('economy') ?? null }),
  select: (selected) => {
    setSetting('economy', selected ?? '');
    set({ selected });
  },
}));
