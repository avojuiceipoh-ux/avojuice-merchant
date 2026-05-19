import { api } from './client';

// ─── Types ─────────────────────────────────────────────
export type StaffRole = 'owner' | 'manager' | 'staff';

export interface Staff {
  id: string;
  name: string;
  role: StaffRole;
  outlet_id: string;
}

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export interface OrderItem {
  name: string;
  quantity: number;
  customizations: Record<string, string | string[]> | null;
}

export interface MerchantOrder {
  id: string;
  status: OrderStatus;
  pickup_code: string;
  notes?: string | null;
  created_at: string;
  customer_name: string | null;
  customer_phone: string | null;
  items: OrderItem[];
}

export interface DailySummary {
  completed_orders: string;
  total_orders: string;
  total_revenue: string;
  total_cups: string;
  pending_count: string;
}

export interface TopProduct {
  name_cn: string;
  qty: string;
}

export interface SummaryResponse {
  success: boolean;
  summary: DailySummary;
  top_products: TopProduct[];
}

// 商家端用的产品视图（含上下架开关）
export interface MerchantProduct {
  id: string;
  category_id: number;
  name_cn: string;
  name_en?: string;
  price: string;
  is_available: boolean;
  outlet_id?: string | null;
}

// ─── API ───────────────────────────────────────────────
export const merchantApi = {
  async login(phone: string, pin: string) {
    const { data } = await api.post<{ success: boolean; token: string; staff: Staff }>(
      '/merchant/login',
      { phone, pin },
    );
    return data;
  },

  async listOrders(status: 'paid' | 'preparing' | 'ready' | 'all' = 'all') {
    const { data } = await api.get<{ success: boolean; orders: MerchantOrder[] }>(
      '/merchant/orders',
      { params: { status } },
    );
    return data;
  },

  async advanceOrderStatus(orderId: string, nextStatus: 'preparing' | 'ready' | 'completed') {
    const { data } = await api.patch<{ success: boolean; message: string }>(
      `/merchant/orders/${orderId}/status`,
      { status: nextStatus },
    );
    return data;
  },

  async toggleOutlet(isOpen: boolean) {
    const { data } = await api.patch<{ success: boolean; message: string }>(
      '/merchant/outlet/toggle',
      { is_open: isOpen },
    );
    return data;
  },

  async getSummary() {
    const { data } = await api.get<SummaryResponse>('/merchant/summary');
    return data;
  },

  async toggleProduct(productId: string, isAvailable: boolean) {
    const { data } = await api.patch<{ success: boolean; message: string }>(
      `/merchant/products/${productId}/toggle`,
      { is_available: isAvailable },
    );
    return data;
  },

  // POS：员工帮 walk-in 顾客下单
  async createPosOrder(payload: {
    items: Array<{
      product_id: string;
      quantity: number;
      customizations?: Record<string, string | string[]>;
    }>;
    payment_method: 'cash' | 'tng' | 'wallet';
    notes?: string;
  }) {
    const { data } = await api.post<{
      success: boolean;
      order_id: string;
      pickup_code: string;
      total_paid: number;
      message: string;
    }>('/merchant/orders', payload);
    return data;
  },

  // 商家端列产品复用顾客端 /products（同时拿分类结构）
  async listProducts(outletId: string) {
    const { data } = await api.get<{
      success: boolean;
      categories: Array<{
        id: number;
        name_cn: string;
        name_en?: string;
        products: MerchantProduct[];
      }>;
    }>('/products', { params: { outlet_id: outletId } });
    return data;
  },
};

// ─── 工具 ──────────────────────────────────────────────
export const formatRM = (s: string | number | undefined): string => {
  const n = typeof s === 'string' ? parseFloat(s) : s ?? 0;
  return `RM ${(Number.isFinite(n) ? (n as number) : 0).toFixed(2)}`;
};

export const formatTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  });

export const elapsedMinutes = (iso: string): number =>
  Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
