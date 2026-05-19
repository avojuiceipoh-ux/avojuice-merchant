/**
 * Merchant App Sentry — 静默包装
 */

export async function initSentry() {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn) return;

  try {
    // @ts-ignore
    const Sentry = await import('sentry-expo');
    Sentry.init({
      dsn,
      enableInExpoDevelopment: false,
      debug: false,
      beforeSend: (event: any) => {
        try {
          if (event.request?.data?.pin) event.request.data.pin = '***';
          if (event.request?.headers?.authorization) {
            event.request.headers.authorization = '***';
          }
        } catch {}
        return event;
      },
    });
    console.log('[Sentry] ✅ 已启用');
  } catch (e: any) {
    console.warn('[Sentry] 加载失败：', e?.message);
  }
}
