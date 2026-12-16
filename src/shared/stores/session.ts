import { create } from 'zustand';

type Session = {
  unlocked: boolean;
  /** Server base URL and username of the signed-in operator. The token is in secure storage. */
  operator: { server: string; username: string } | null;
  setUnlocked: (v: boolean) => void;
  setOperator: (o: Session['operator']) => void;
};

export const useSession = create<Session>((set) => ({
  unlocked: false,
  operator: null,
  setUnlocked: (unlocked) => set({ unlocked }),
  setOperator: (operator) => set({ operator }),
}));
