/**
 * escpos.ts — ESC/POS 指令字节流构造
 *
 * 适用于：Xprinter / GP / GOOJPRT 等通用 ESC/POS 热敏打印机
 * 协议参考：Epson ESC/POS Application Programming Guide
 */

const ESC = 0x1B;
const GS  = 0x1D;
const LF  = 0x0A;

export const POS = {
  INIT:        [ESC, 0x40],
  ALIGN_LEFT:  [ESC, 0x61, 0x00],
  ALIGN_CTR:   [ESC, 0x61, 0x01],
  ALIGN_RIGHT: [ESC, 0x61, 0x02],
  BOLD_ON:     [ESC, 0x45, 0x01],
  BOLD_OFF:    [ESC, 0x45, 0x00],
  SIZE_2X:     [GS, 0x21, 0x11],     // 双倍宽高
  SIZE_NORMAL: [GS, 0x21, 0x00],
  CUT:         [GS, 0x56, 0x42, 0x00], // 80mm 部分切纸；58mm 是手撕
  CODEPAGE_GB: [ESC, 0x74, 0x15],    // GB18030 codepage 21
  FEED:        (n: number) => [ESC, 0x64, Math.max(0, Math.min(255, n))],
} as const;

/** 把 ESC/POS 指令数组转成 base64 — react-native-bluetooth-classic 写入要 base64 */
export function bytesToBase64(bytes: number[]): string {
  const u8 = new Uint8Array(bytes);
  // RN 没有 btoa(binary)，用 Buffer 风格
  let bin = '';
  for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
  // global.btoa 在 RN 是支持的（hermes 内置）
  // @ts-ignore
  return typeof btoa !== 'undefined' ? btoa(bin) : Buffer.from(u8).toString('base64');
}

/**
 * 把字符串按 GB18030 编码成字节数组（中文打印用）
 * 用 TextEncoder 不行（默认 UTF-8），用动态 import iconv-lite
 */
export async function encodeGB(text: string): Promise<number[]> {
  try {
    // @ts-ignore
    const iconv = require('iconv-lite');
    const buf: Buffer = iconv.encode(text, 'gb18030');
    return Array.from(buf);
  } catch {
    // Fallback: 按 UTF-8（英文 OK，中文会乱码）
    const u8 = new TextEncoder().encode(text);
    return Array.from(u8);
  }
}

/** 把已构造好的"字符串部分"和"指令部分"拼成一段 base64 payload */
export async function buildPayload(parts: Array<number[] | string>): Promise<string> {
  const bytes: number[] = [];
  for (const p of parts) {
    if (typeof p === 'string') {
      bytes.push(...(await encodeGB(p)));
    } else {
      bytes.push(...p);
    }
  }
  return bytesToBase64(bytes);
}
