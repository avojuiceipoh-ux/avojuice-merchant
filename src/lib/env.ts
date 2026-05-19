/**
 * 环境配置 — 商家操作端 App
 */

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  'https://avojuice-backend-production.up.railway.app';

// V1 单门店；多门店阶段（V2）由后端 staff.outlet_id 驱动
export const DEFAULT_OUTLET_ID =
  process.env.EXPO_PUBLIC_OUTLET_ID ?? '4c85f747-b1ff-40fa-b639-7e03f99307d3';

export const STORAGE_KEYS = {
  token: '@avojuice-merchant/token',
  staff: '@avojuice-merchant/staff',
  lastSeenOrderIds: '@avojuice-merchant/last-seen-orders',
} as const;

/** 轮询间隔（毫秒）— V2 升级 WebSocket 后这个常量留作 fallback */
export const ORDER_POLL_INTERVAL_MS = 5000;
