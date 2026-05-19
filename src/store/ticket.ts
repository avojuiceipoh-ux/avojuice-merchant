/**
 * Ticket Store — POS 当前正在下的单（员工帮顾客点）
 *
 * 跟顾客 App 的 cart 概念一样，但不持久化（员工换班/重启不需要保留）
 */

import { create } from 'zustand';

export interface TicketItem {
  /** 同产品同选项组合的唯一 key */
  line_id: string;
  product_id: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  customizations: Record<string, string>;
  customizations_label: string; // "全糖 / 加椰果"
}

interface TicketState {
  items: TicketItem[];
  notes: string;

  add: (item: TicketItem) => void;
  increment: (lineId: string) => void;
  decrement: (lineId: string) => void;
  remove: (lineId: string) => void;
  setNotes: (n: string) => void;
  clear: () => void;

  total: () => number;
  count: () => number;
}

export const useTicketStore = create<TicketState>((set, get) => ({
  items: [],
  notes: '',

  add(item) {
    const items = [...get().items];
    const existing = items.find((i) => i.line_id === item.line_id);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      items.push(item);
    }
    set({ items });
  },

  increment(lineId) {
    set({
      items: get().items.map((i) =>
        i.line_id === lineId ? { ...i, quantity: i.quantity + 1 } : i,
      ),
    });
  },

  decrement(lineId) {
    const items = get()
      .items.map((i) => (i.line_id === lineId ? { ...i, quantity: i.quantity - 1 } : i))
      .filter((i) => i.quantity > 0);
    set({ items });
  },

  remove(lineId) {
    set({ items: get().items.filter((i) => i.line_id !== lineId) });
  },

  setNotes(n) {
    set({ notes: n });
  },

  clear() {
    set({ items: [], notes: '' });
  },

  total() {
    return get().items.reduce((s, i) => s + i.unit_price * i.quantity, 0);
  },

  count() {
    return get().items.reduce((s, i) => s + i.quantity, 0);
  },
}));
