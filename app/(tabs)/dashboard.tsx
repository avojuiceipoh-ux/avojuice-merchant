import { useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, RefreshControl, Alert } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Screen } from '../../src/components/Screen';
import { Button } from '../../src/components/Button';
import { merchantApi, formatRM } from '../../src/api/merchant';
import { useAuthStore } from '../../src/store/auth';

export default function DashboardScreen() {
  const qc = useQueryClient();
  const staff = useAuthStore((s) => s.staff);

  // V1：营业状态用本地 state（toggle 成功后回写）；V2 改成从 /outlets 拿真实状态
  const [isOpen, setIsOpen] = useState(true);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['merchant-summary'],
    queryFn: () => merchantApi.getSummary(),
    refetchInterval: 30000, // 30 秒刷新一次
  });

  const toggle = useMutation({
    mutationFn: (next: boolean) => merchantApi.toggleOutlet(next),
    onSuccess: (_data, next) => {
      setIsOpen(next);
      Alert.alert(next ? '✅ 已开档' : '🔒 已收摊', next ? '可以开始接单了' : '当前停止接单');
      qc.invalidateQueries({ queryKey: ['merchant-orders'] });
    },
    onError: (e: any) => Alert.alert('操作失败', e?.message ?? '请重试'),
  });

  const summary = data?.summary;
  const topProducts = data?.top_products ?? [];

  return (
    <Screen bg="bg-ink-50">
      {/* Header */}
      <View className="px-5 pt-2 pb-3 bg-white border-b border-ink-100">
        <Text className="text-2xl font-bold text-ink-900">主面板</Text>
        <Text className="text-xs text-ink-500 mt-0.5">
          欢迎，{staff?.name ?? '员工'} · {today()}
        </Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 12 }}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#52c41a" />
        }
      >
        {/* 营业开关 */}
        <View
          className={`p-5 rounded-3xl mb-3 ${
            isOpen ? 'bg-brand-500' : 'bg-ink-700'
          }`}
        >
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-white/80 text-sm">当前状态</Text>
              <Text className="text-white text-2xl font-bold mt-1">
                {isOpen ? '✅ 营业中' : '🔒 已收摊'}
              </Text>
              <Text className="text-white/70 text-xs mt-1">
                {isOpen ? '顾客 App 显示可下单' : '顾客 App 显示打烊，停止接单'}
              </Text>
            </View>
            <View className="w-28">
              <Button
                variant={isOpen ? 'destructive' : 'primary'}
                fullWidth
                loading={toggle.isPending}
                onPress={() => toggle.mutate(!isOpen)}
              >
                {isOpen ? '收摊' : '开档'}
              </Button>
            </View>
          </View>
        </View>

        {/* KPI */}
        {isLoading ? (
          <View className="py-12 items-center">
            <ActivityIndicator color="#52c41a" />
          </View>
        ) : (
          <>
            <View className="flex-row -mx-1">
              <Stat
                label="今日营业额"
                value={formatRM(summary?.total_revenue)}
                color="text-brand-600"
                bg="bg-brand-50"
              />
              <Stat
                label="完成订单"
                value={summary?.completed_orders ?? '0'}
                color="text-blue-600"
                bg="bg-blue-50"
              />
            </View>
            <View className="flex-row -mx-1 mt-2">
              <Stat
                label="待处理"
                value={summary?.pending_count ?? '0'}
                color="text-amber-600"
                bg="bg-amber-50"
              />
              <Stat
                label="已售杯数"
                value={summary?.total_cups ?? '0'}
                color="text-purple-600"
                bg="bg-purple-50"
              />
            </View>
          </>
        )}

        {/* Top 5 产品 */}
        <View className="mt-4 p-4 bg-white rounded-3xl">
          <Text className="text-sm font-bold text-ink-900 mb-3">🏆 今日畅销 Top 5</Text>
          {topProducts.length === 0 ? (
            <Text className="text-center text-ink-400 text-sm py-6">还没卖出杯</Text>
          ) : (
            topProducts.map((p, idx) => (
              <View
                key={p.name_cn}
                className={`flex-row items-center py-2 ${
                  idx < topProducts.length - 1 ? 'border-b border-ink-100' : ''
                }`}
              >
                <View
                  className={`w-7 h-7 rounded-full items-center justify-center mr-3 ${
                    idx === 0 ? 'bg-yellow-400' : idx === 1 ? 'bg-gray-300' : idx === 2 ? 'bg-amber-700' : 'bg-ink-200'
                  }`}
                >
                  <Text className="text-white text-xs font-bold">{idx + 1}</Text>
                </View>
                <Text className="flex-1 text-sm text-ink-900 font-medium">{p.name_cn}</Text>
                <Text className="text-sm font-bold text-brand-600">{p.qty} 杯</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

function Stat({ label, value, color, bg }: { label: string; value: string; color: string; bg: string }) {
  return (
    <View className={`flex-1 mx-1 p-4 rounded-2xl ${bg}`}>
      <Text className="text-xs text-ink-500">{label}</Text>
      <Text className={`text-2xl font-bold mt-1 ${color}`}>{value}</Text>
    </View>
  );
}

function today(): string {
  return new Date().toLocaleDateString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  });
}
