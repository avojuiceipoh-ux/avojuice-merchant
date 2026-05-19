/**
 * Printer Store — 打印机配置持久化
 *
 * 保存两台打印机的角色绑定（前台/后厨），重启后自动加载
 */

import { create } from 'zustand';
import { storage } from '../lib/storage';
import type { PrinterConfig, PrinterRole } from '../lib/printers/PrinterManager';

const STORAGE_KEY = '@avojuice-merchant/printers';

interface PrintersState {
  configs: Record<PrinterRole, PrinterConfig | null>;
  hydrated: boolean;

  hydrate: () => Promise<void>;
  setPrinter: (config: PrinterConfig) => Promise<void>;
  removePrinter: (role: PrinterRole) => Promise<void>;
}

export const usePrintersStore = create<PrintersState>((set, get) => ({
  configs: { cashier: null, kitchen: null },
  hydrated: false,

  async hydrate() {
    const saved = (await storage.get<Record<PrinterRole, PrinterConfig | null>>(STORAGE_KEY)) ?? {
      cashier: null,
      kitchen: null,
    };
    set({ configs: saved, hydrated: true });
  },

  async setPrinter(config) {
    const configs = { ...get().configs, [config.role]: config };
    await storage.set(STORAGE_KEY, configs);
    set({ configs });
  },

  async removePrinter(role) {
    const configs = { ...get().configs, [role]: null };
    await storage.set(STORAGE_KEY, configs);
    set({ configs });
  },
}));
