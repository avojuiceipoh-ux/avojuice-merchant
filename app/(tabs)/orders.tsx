import { useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Vibration,
  Alert,
} from 'react-native';
import { Audio } from 'expo-av';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Screen } from '../../src/components/Screen';
import { Button } from '../../src/components/Button';
import {
  merchantApi,
  type MerchantOrder,
  elapsedMinutes,
  formatTime,
} from '../../src/api/merchant';
import { ORDER_POLL_INTERVAL_MS, STORAGE_KEYS } from '../../src/lib/env';
import { storage } from '../../src/lib/storage';
import { printOrder } from '../../src/lib/printers/printOrder';

// 简化版：只显示 2 列 — 新订单（待制作 / 制作中）和 可取餐
type ColumnKey = 'pending' | 'ready';

const COLUMN_LABEL: Record<ColumnKey, { title: string; emoji: string; color: string }> = {
  pending: { title: '新订单',  emoji: '🆕', color: 'bg-amber-50 border-amber-200' },
  ready:   { title: '可取餐',  emoji: '🎉', color: 'bg-brand-50 border-brand-300' },
};

const ACTION: Record<ColumnKey, { label: string; variant: 'primary' | 'warning' | 'destructive'; nextStatus: 'ready' | 'completed' }> = {
  pending: { label: '通知取餐 →', variant: 'warning', nextStatus: 'ready' },
  ready:   { label: '完成 ✓',     variant: 'primary', nextStatus: 'completed' },
};

export default function OrdersScreen() {
  const qc = useQueryClient();
  const lastSeenRef = useRef<Set<string>>(new Set());
  const soundRef = useRef<Audio.Sound | null>(null);

  // 启动时预加载提示音 + 还原已见过的订单 ID
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await Audio.setAudioModeAsync({ playsInSilentModeIOS: true, shouldDuckAndroid: true });
        const { sound } = await Audio.Sound.createAsync(require('../../assets/ding.wav'));
        if (cancelled) {
          await sound.unloadAsync();
          return;
        }
        soundRef.current = sound;
      } catch (e) {
        console.warn('[ding sound load failed]', e);
      }

      const ids = (await storage.get<string[]>(STORAGE_KEYS.lastSeenOrderIds)) ?? [];
      lastSeenRef.current = new Set(ids);
    })();
    return () => {
      cancelled = true;
      soundRef.current?.unloadAsync();
    };
  }, []);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['merchant-orders'],
    queryFn: () => merchantApi.listOrders('all'),
    refetchInterval: ORDER_POLL_INTERVAL_MS,
  });

  const orders = data?.orders ?? [];

  // 新单检测 → 震动 + 提示音
  useEffect(() => {
    if (!orders.length) return;
    const newPaidOrders = orders.filter(
      (o) => (o.status === 'paid' || o.status === 'preparing') && !lastSeenRef.current.has(o.id),
    );
    if (newPaidOrders.length > 0 && lastSeenRef.current.size > 0) {
      Vibration.vibrate([0, 300, 100, 300]);
      // 播放叮咚提示音
      (async () => {
        try {
          if (soundRef.current) {
            await soundRef.current.setPositionAsync(0);
            await soundRef.current.playAsync();
          }
        } catch (e) {
          console.warn('[ding play failed]', e);
        }
      })();
      // 自动打后厨单（App 来单 → 后厨立即知道）
      for (const o of newPaidOrders) {
        printOrder({
          pickup_code: o.pickup_code,
          items: o.items.map((it) => ({
            name: it.name,
            quantity: it.quantity,
            customizations: it.customizations,
          })),
          subtotal: 0, total: 0,
          payment_method: 'App 在线',
          notes: o.notes ?? undefined,
          customer_name: o.customer_name,
          customer_phone: o.customer_phone,
        }, { cashier: false, kitchen: true }).catch(() => {});
      }
    }
    const ids = orders.map((o) => o.id);
    lastSeenRef.current = new Set(ids);
    storage.set(STORAGE_KEYS.lastSeenOrderIds, ids);
  }, [orders]);

  // 按"新订单 / 可取餐"两列分组（paid + preparing 合并到"新订单"）
  const grouped = useMemo(() => {
    const g: Record<ColumnKey, MerchantOrder[]> = { pending: [], ready: [] };
    orders.forEach((o) => {
      if (o.status === 'paid' || o.status === 'preparing') g.pending.push(o);
      else if (o.status === 'ready') g.ready.push(o);
    });
    return g;
  }, [orders]);

  const advance = useMutation({
    mutationFn: ({ orderId, next }: { orderId: string; next: 'ready' | 'completed' }) =>
      merchantApi.advanceOrderStatus(orderId, next),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['merchant-orders'] }),
    onError: (e: any) => Alert.alert('操作失败', e?.message ?? '请重试'),
  });

  if (isLoading) {
    return (
      <Screen bg="bg-ink-50">
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#52c41a" />
          <Text className="text-ink-500 mt-3">加载订单中...</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen bg="bg-ink-50">
      {/* Header */}
      <View className="px-5 pt-2 pb-3 bg-white border-b border-ink-100">
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="text-2xl font-bold text-ink-900">订单队列</Text>
            <Text className="text-xs text-ink-500 mt-0.5">
              每 {ORDER_POLL_INTERVAL_MS / 1000} 秒自动刷新 · 总计 {grouped.pending.length + grouped.ready.length} 单
            </Text>
          </View>
          <Pressable
            onPress={() => refetch()}
            className="px-3 py-2 rounded-full bg-ink-100 active:bg-ink-200"
          >
            <Text className="text-sm text-ink-700">🔄 刷新</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        horizontal
        contentContainerStyle={{ paddingHorizontal: 8, paddingTop: 12 }}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#52c41a" />
        }
      >
        {(['pending', 'ready'] as ColumnKey[]).map((key) => (
          <Column
            key={key}
            columnKey={key}
            orders={grouped[key]}
            onAdvance={(orderId) =>
              advance.mutate({ orderId, next: ACTION[key].nextStatus })
            }
            advancing={advance.isPending}
          />
        ))}
      </ScrollView>
    </Screen>
  );
}

// ─── Column ────────────────────────────────────────────
function Column({
  columnKey,
  orders,
  onAdvance,
  advancing,
}: {
  columnKey: ColumnKey;
  orders: MerchantOrder[];
  onAdvance: (id: string) => void;
  advancing: boolean;
}) {
  const meta = COLUMN_LABEL[columnKey];
  const action = ACTION[columnKey];

  return (
    <View className="w-80 mx-1.5">
      <View className={`px-3 py-2 rounded-t-2xl border ${meta.color}`}>
        <View className="flex-row items-center justify-between">
          <Text className="text-base font-bold text-ink-900">
            {meta.emoji} {meta.title}
          </Text>
          <View className="px-2 py-0.5 rounded-full bg-white">
            <Text className="text-xs font-bold text-ink-700">{orders.length}</Text>
          </View>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingVertical: 8 }}>
        {orders.length === 0 ? (
          <View className="items-center justify-center py-12">
            <Text className="text-4xl mb-2">🌱</Text>
            <Text className="text-ink-400 text-sm">
              {columnKey === 'pending' ? '暂无新订单' : '没有待取餐订单'}
            </Text>
          </View>
        ) : (
          orders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              actionLabel={action.label}
              actionVariant={action.variant}
              onAction={() => onAdvance(order.id)}
              actionLoading={advancing}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

// ─── Order Card ────────────────────────────────────────
function OrderCard({
  order,
  actionLabel,
  actionVariant,
  onAction,
  actionLoading,
}: {
  order: MerchantOrder;
  actionLabel: string;
  actionVariant: 'primary' | 'warning' | 'destructive';
  onAction: () => void;
  actionLoading: boolean;
}) {
  const minutes = elapsedMinutes(order.created_at);
  const isUrgent = (order.status === 'paid' || order.status === 'preparing') && minutes >= 5;

  return (
    <View
      className={`mb-2 p-3 bg-white rounded-2xl border ${
        isUrgent ? 'border-red-300' : 'border-ink-100'
      }`}
    >
      <View className="flex-row items-start justify-between mb-2">
        <View>
          <Text className="text-xs text-ink-500">取餐码</Text>
          <Text className="text-2xl font-bold text-brand-600 tracking-wider">
            {order.pickup_code}
          </Text>
        </View>
        <View className="items-end">
          <Text className="text-xs text-ink-400">{formatTime(order.created_at)}</Text>
          <Text className={`text-xs mt-0.5 ${isUrgent ? 'text-red-500 font-bold' : 'text-ink-400'}`}>
            {minutes} 分钟前{isUrgent ? ' ⚠️' : ''}
          </Text>
        </View>
      </View>

      <View className="bg-ink-50 rounded-xl p-2.5 mb-2">
        {order.items.map((item, idx) => (
          <View
            key={idx}
            className={`flex-row items-start ${idx > 0 ? 'mt-2 pt-2 border-t border-ink-100' : ''}`}
          >
            <View className="w-7 h-7 rounded-full bg-brand-500 items-center justify-center mr-2">
              <Text className="text-white text-xs font-bold">×{item.quantity}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-sm font-semibold text-ink-900">{item.name}</Text>
              {item.customizations && Object.keys(item.customizations).length > 0 ? (
                <Text className="text-xs text-ink-500 mt-0.5">
                  {Object.values(item.customizations).join(' / ')}
                </Text>
              ) : null}
            </View>
          </View>
        ))}
      </View>

      {order.customer_name || order.notes ? (
        <View className="mb-2">
          {order.customer_name ? (
            <Text className="text-xs text-ink-500">
              顾客：<Text className="text-ink-700 font-medium">{order.customer_name}</Text>
            </Text>
          ) : null}
          {order.notes ? (
            <View className="mt-1 px-2 py-1 bg-amber-50 rounded-lg">
              <Text className="text-xs text-amber-800">📝 {order.notes}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <Button
        fullWidth
        size="sm"
        variant={actionVariant}
        loading={actionLoading}
        onPress={onAction}
      >
        {actionLabel}
      </Button>
    </View>
  );
}
