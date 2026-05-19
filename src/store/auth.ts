import { create } from 'zustand';
import { STORAGE_KEYS } from '../lib/env';
import { storage } from '../lib/storage';
import type { Staff } from '../api/merchant';

interface AuthState {
  staff: Staff | null;
  token: string | null;
  hydrated: boolean;

  hydrate: () => Promise<void>;
  setAuth: (token: string, staff: Staff) => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  staff: null,
  token: null,
  hydrated: false,

  async hydrate() {
    const [token, staff] = await Promise.all([
      storage.get<string>(STORAGE_KEYS.token),
      storage.get<Staff>(STORAGE_KEYS.staff),
    ]);
    set({ token, staff, hydrated: true });
  },

  async setAuth(token, staff) {
    await Promise.all([
      storage.set(STORAGE_KEYS.token, token),
      storage.set(STORAGE_KEYS.staff, staff),
    ]);
    set({ token, staff });
  },

  async signOut() {
    await storage.multiRemove([STORAGE_KEYS.token, STORAGE_KEYS.staff]);
    set({ token: null, staff: null });
  },
}));

export const useIsAuthed = () => useAuthStore((s) => !!s.token);
