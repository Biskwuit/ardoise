import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type StoredAccount = {
  id: string;
  url: string;
  kind: 6 | 7;
  username: string;
  deviceUUID: string;
  navigatorIdentifier?: string;
  displayName: string;
  className?: string;
  school: string;
  avatarUrl?: string;
  /** local file:// photo (picked from the gallery or downloaded from PRONOTE) */
  customAvatar?: string;
  /** Turboself account e-mail (password lives in SecureStore) */
  turboselfEmail?: string;
  /** canteen card scanned with the camera, redrawn for the terminal */
  canteenCard?: { data: string; type: string };
  /** parent accounts: which child resource is selected */
  childIndex: number;
  children: { name: string; className?: string }[];
  needsRelogin?: boolean;
  createdAt: number;
};

type AccountsState = {
  accounts: StoredAccount[];
  activeId: string | null;
  hydrated: boolean;
  add: (a: StoredAccount) => void;
  update: (id: string, patch: Partial<StoredAccount>) => void;
  remove: (id: string) => void;
  setActive: (id: string) => void;
};

export const useAccounts = create<AccountsState>()(
  persist(
    (set) => ({
      accounts: [],
      activeId: null,
      hydrated: false,
      add: (a) =>
        set((s) => ({ accounts: [...s.accounts.filter((x) => x.id !== a.id), a], activeId: a.id })),
      update: (id, patch) =>
        set((s) => ({ accounts: s.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)) })),
      remove: (id) =>
        set((s) => {
          const accounts = s.accounts.filter((a) => a.id !== id);
          return { accounts, activeId: s.activeId === id ? (accounts[0]?.id ?? null) : s.activeId };
        }),
      setActive: (id) => set({ activeId: id }),
    }),
    {
      name: 'ardoise-accounts',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ accounts: s.accounts, activeId: s.activeId }),
      onRehydrateStorage: () => () => useAccounts.setState({ hydrated: true }),
    },
  ),
);

export function useActiveAccount(): StoredAccount | undefined {
  return useAccounts((s) => s.accounts.find((a) => a.id === s.activeId));
}

export const getActiveAccount = () => {
  const s = useAccounts.getState();
  return s.accounts.find((a) => a.id === s.activeId);
};

const tokenKey = (id: string) => `token_${id.replace(/[^a-zA-Z0-9._-]/g, '')}`;

export const tokens = {
  get: (id: string) => SecureStore.getItemAsync(tokenKey(id)),
  set: (id: string, token: string) => SecureStore.setItemAsync(tokenKey(id), token),
  remove: (id: string) => SecureStore.deleteItemAsync(tokenKey(id)),
};
