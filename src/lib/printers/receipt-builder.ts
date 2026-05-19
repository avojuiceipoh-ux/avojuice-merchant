/**
 * receipt-builder.ts — 收据 / 制作单内容模板
 *
 * 输入：订单数据
 * 输出：base64 编码的 ESC/POS 字节流
 */

import { POS, buildPayload } from './escpos';

const LF = 0x0A;

interface ReceiptItem {
  name: string;
  quantity: number;
  unit_price?: number;
  customizations?: Record<string, string | string[]> | null;
  note?: string;
}

interface ReceiptInput {
  shop_name: string;
  shop_addr?: string;
  shop_phone?: string;
  pickup_code: string;
  items: ReceiptItem[];
  subtotal: number;
  discount?: number;
  total: number;
  payment_method: string;
  notes?: string;
  customer_name?: string | null;
  customer_phone?: string | null;
  width_mm?: 58 | 80;
  created_at?: Date;
}

const COL = (w: 58 | 80) => (w === 58 ? 32 : 48);

/** 两端对齐：左 + 右，中间补空格。中文字符按 2 列宽度估算 */
function lineLR(left: string, right: string, width: number): string {
  const w = (s: string) => {
    let n = 0;
    for (const ch of s) n += ch.charCodeAt(0) > 127 ? 2 : 1;
    return n;
  };
  const total = w(left) + w(right);
  const pad = Math.max(1, width - total);
  return left + ' '.repeat(pad) + right;
}

function hr(width: number): string {
  return '-'.repeat(width);
}

/** 前台收据 — 给顾客 */
export async function buildCashierReceipt(input: ReceiptInput): Promise<string> {
  const w = input.width_mm ?? 58;
  const cols = COL(w);
  const date = input.created_at ?? new Date();
  const dateStr =
    date.toLocaleString('zh-CN', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit',
      timeZone: 'Asia/Kuala_Lumpur', hour12: false,
    });

  const parts: Array<number[] | string> = [
    POS.INIT,
    POS.CODEPAGE_GB,

    // 标题
    POS.ALIGN_CTR,
    POS.SIZE_2X,
    `${input.shop_name}\n`,
    POS.SIZE_NORMAL,
    ...(input.shop_addr ? [`${input.shop_addr}\n`] : []),
    ...(input.shop_phone ? [`${input.shop_phone}\n`] : []),

    [LF],
    POS.ALIGN_LEFT,
    `${dateStr}\n`,
    `取餐码: `,
    POS.BOLD_ON,
    POS.SIZE_2X,
    `${input.pickup_code}\n`,
    POS.SIZE_NORMAL,
    POS.BOLD_OFF,

    `${hr(cols)}\n`,
  ];

  // 商品行
  for (const item of input.items) {
    const lineTotal = (item.unit_price ?? 0) * item.quantity;
    parts.push(`${lineLR(`${item.quantity}x ${item.name}`, `RM ${lineTotal.toFixed(2)}`, cols)}\n`);
    if (item.customizations && Object.keys(item.customizations).length > 0) {
      const optStr = Object.values(item.customizations).join(' / ');
      parts.push(`  ${optStr}\n`);
    }
    if (item.note) parts.push(`  备注: ${item.note}\n`);
  }

  parts.push(`${hr(cols)}\n`);

  // 金额
  parts.push(`${lineLR('小计', `RM ${input.subtotal.toFixed(2)}`, cols)}\n`);
  if ((input.discount ?? 0) > 0) {
    parts.push(`${lineLR('优惠', `-RM ${input.discount!.toFixed(2)}`, cols)}\n`);
  }
  parts.push(
    POS.BOLD_ON,
    `${lineLR('合计', `RM ${input.total.toFixed(2)}`, cols)}\n`,
    POS.BOLD_OFF,
    `${lineLR('支付方式', input.payment_method, cols)}\n`,
  );

  if (input.notes) {
    parts.push([LF], `备注: ${input.notes}\n`);
  }

  parts.push(
    [LF],
    POS.ALIGN_CTR,
    `感谢您的光临\n`,
    `爱我果饮 ❤️ 真水果\n`,
    POS.FEED(4),
  );

  if (w === 80) parts.push(POS.CUT);

  return await buildPayload(parts);
}

/** 后厨制作单 — 给师傅 */
export async function buildKitchenTicket(input: ReceiptInput): Promise<string> {
  const w = input.width_mm ?? 58;
  const cols = COL(w);

  const parts: Array<number[] | string> = [
    POS.INIT,
    POS.CODEPAGE_GB,

    POS.ALIGN_CTR,
    POS.SIZE_2X,
    POS.BOLD_ON,
    `制作单\n`,
    POS.SIZE_NORMAL,
    POS.BOLD_OFF,

    [LF],
    POS.ALIGN_LEFT,
    `取餐码: `,
    POS.SIZE_2X,
    POS.BOLD_ON,
    `${input.pickup_code}\n`,
    POS.SIZE_NORMAL,
    POS.BOLD_OFF,

    `时间: ${(input.created_at ?? new Date()).toLocaleTimeString('zh-CN', {
      hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur',
    })}\n`,
    ...(input.customer_name ? [`顾客: ${input.customer_name}\n`] : []),
    `${hr(cols)}\n`,
  ];

  // 商品行（制作单只关心做什么，金额不要）
  for (const item of input.items) {
    parts.push(
      POS.BOLD_ON,
      POS.SIZE_2X,
      `${item.quantity}× ${item.name}\n`,
      POS.SIZE_NORMAL,
      POS.BOLD_OFF,
    );
    if (item.customizations && Object.keys(item.customizations).length > 0) {
      const optStr = Object.values(item.customizations).join(' / ');
      parts.push(`  → ${optStr}\n`);
    }
    if (item.note) parts.push(`  ⚠ ${item.note}\n`);
    parts.push([LF]);
  }

  if (input.notes) {
    parts.push(`${hr(cols)}\n`, `整单备注:\n${input.notes}\n`);
  }

  parts.push(POS.FEED(4));
  if (w === 80) parts.push(POS.CUT);

  return await buildPayload(parts);
}

/** 测试打印 — 验证打印机连通和编码 */
export async function buildTestTicket(role: 'cashier' | 'kitchen', width: 58 | 80 = 58): Promise<string> {
  const cols = COL(width);
  const parts: Array<number[] | string> = [
    POS.INIT,
    POS.CODEPAGE_GB,
    POS.ALIGN_CTR,
    POS.SIZE_2X,
    POS.BOLD_ON,
    `测试打印\n`,
    POS.SIZE_NORMAL,
    POS.BOLD_OFF,
    [LF],
    POS.ALIGN_LEFT,
    `角色: ${role === 'cashier' ? '前台收据机' : '后厨制作机'}\n`,
    `宽度: ${width}mm (${cols} 列)\n`,
    `时间: ${new Date().toLocaleString('zh-CN')}\n`,
    `${hr(cols)}\n`,
    `中文字符: 牛油果奶昔 草莓 葡萄柚\n`,
    `English: Avocado Smoothie\n`,
    `数字符号: RM 12.50 × 2 = 25.00\n`,
    `${hr(cols)}\n`,
    POS.ALIGN_CTR,
    `✅ 如果你能看到这些字\n`,
    `打印机配置成功\n`,
    POS.FEED(4),
  ];
  if (width === 80) parts.push(POS.CUT);
  return await buildPayload(parts);
}
