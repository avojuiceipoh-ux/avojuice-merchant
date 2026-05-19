import '../global.css';

import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { queryClient } from '../src/lib/queryClient';
import { useAuthStore } from '../src/store/auth';
import { usePrintersStore } from '../src/store/printers';
import { initSentry } from '../src/lib/sentry';

export default function RootLayout() {
  const hydrate = useAuthStore((s) => s.hydrate);
  const hydrated = useAuthStore((s) => s.hydrated);
  const token = useAuthStore((s) => s.token);
  const router = useRouter();
  const segments = useSegments();

  const hydratePrinters = usePrintersStore((s) => s.hydrate);

  // 启动时还原登录态 + 打印机配置
  useEffect(() => {
    hydrate().catch((e) => console.error('[hydrate]', e));
    hydratePrinters().catch((e) => console.error('[hydrate printers]', e));
    initSentry();
  }, [hydrate, hydratePrinters]);

  // 登录守卫：hydrate 完成后，根据 token 把用户引到 login 或 tabs
  useEffect(() => {
    if (!hydrated) return;
    const inAuthGroup = segments[0] === 'login';
    if (!token && !inAuthGroup) {
      router.replace('/login');
    } else if (token && inAuthGroup) {
      router.replace('/(tabs)/pos');
    }
  }, [hydrated, token, segments, router]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="login" />
            <Stack.Screen name="printers" options={{ animation: 'slide_from_right' }} />
          </Stack>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
