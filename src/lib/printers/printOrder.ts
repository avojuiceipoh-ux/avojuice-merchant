/**
 * printOrder — 统一打印订单（前台 + 后厨同时打）
 *
 * 失败不抛错，只 console.warn。订单流程不应该因为打印失败而中断。
 */

import { PrinterManager } from './PrinterManager';
import { buildCashierReceipt, buildKitchenTicket } from './receipt-builder';
import { usePrintersStore } from '../../store/printers';

interface PrintOrderInput {
  pickup_code: string;
  items: Array<{
    name: string;
    quantity: number;
    unit_price?: number;
    customizations?: Record<string, string | string[]> | null;
    note?: string;
  }>;
  subtotal: number;
  discount?: number;
  total: number;
  payment_method: string;
  notes?: string;
  customer_name?: string | null;
  customer_phone?: string | null;
}

const SHOP_INFO = {
  name: '爱我果饮',
  addr: 'UTAR 校园',
  phone: '+60 12-XXX XXXX',
};

export async function printOrder(input: PrintOrderInput, opts?: {
  cashier?: boolean;
  kitchen?: boolean;
}) {
  const printCashier = opts?.cashier !== false;
  const printKitchen = opts?.kitchen !== false;

  const configs = usePrintersStore.getState().configs;
  const results = { cashier: false, kitchen: false };

  // 前台收据
  if (printCashier && configs.cashier) {
    try {
      const payload = await buildCashierReceipt({
        shop_name: SHOP_INFO.name,
        shop_addr: SHOP_INFO.addr,
        shop_phone: SHOP_INFO.phone,
        width_mm: configs.cashier.width_mm,
        ...input,
      });
      results.cashier = await PrinterManager.print('cashier', payload);
    } catch (e: any) {
      console.warn('[printOrder] cashier failed', e?.message);
    }
  }

  // 后厨制作单
  if (printKitchen && configs.kitchen) {
    try {
      const payload = await buildKitchenTicket({
        shop_name: SHOP_INFO.name,
        width_mm: configs.kitchen.width_mm,
        ...input,
      });
      results.kitchen = await PrinterManager.print('kitchen', payload);
    } catch (e: any) {
      console.warn('[printOrder] kitchen failed', e?.message);
    }
  }

  return results;
}
