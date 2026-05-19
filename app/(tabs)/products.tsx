import {
  View,
  Text,
  ScrollView,
  Switch,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Screen } from '../../src/components/Screen';
import { merchantApi, formatRM, type MerchantProduct } from '../../src/api/merchant';
import { DEFAULT_OUTLET_ID } from '../../src/lib/env';

export default function ProductsScreen() {
  const qc = useQueryClient();

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['merchant-products'],
    queryFn: () => merchantApi.listProducts(DEFAULT_OUTLET_ID),
  });

  const toggle = useMutation({
    mutationFn: ({ id, next }: { id: string; next: boolean }) =>
      merchantApi.toggleProduct(id, next),
    onMutate: async ({ id, next }) => {
      // 乐观更新
      await qc.cancelQueries({ queryKey: ['merchant-products'] });
      const prev = qc.getQueryData<any>(['merchant-products']);
      qc.setQueryData<any>(['merchant-products'], (old: any) => {
        if (!old) return old;
        return {
          ...old,
          categories: old.categories.map((c: any) => ({
            ...c,
            products: c.products.map((p: MerchantProduct) =>
              p.id === id ? { ...p, is_available: next } : p,
            ),
          })),
        };
      });
      return { prev };
    },
    onError: (_e, _vars, ctx: any) => {
      if (ctx?.prev) qc.setQueryData(['merchant-products'], ctx.prev);
      Alert.alert('切换失败', '请重试');
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['merchant-products'] }),
  });

  const categories = data?.categories ?? [];

  return (
    <Screen bg="bg-ink-50">
      {/* Header */}
      <View className="px-5 pt-2 pb-3 bg-white border-b border-ink-100">
        <Text className="text-2xl font-bold text-ink-900">产品管理</Text>
        <Text className="text-xs text-ink-500 mt-0.5">
          原料不够时临时下架；菜单 / 价格修改请到 Admin 后台
        </Text>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#52c41a" />
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingVertical: 12 }}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#52c41a" />
          }
        >
          {categories.map((cat) => (
            <View key={cat.id} className="mb-4">
              <Text className="px-5 text-sm font-bold text-ink-700 mb-2">
                {cat.name_cn}（{cat.products.length}）
              </Text>
              <View className="mx-3 bg-white rounded-2xl overflow-hidden">
                {cat.products.map((p, idx) => (
                  <View
                    key={p.id}
                    className={`flex-row items-center px-4 py-3 ${
                      idx < cat.products.length - 1 ? 'border-b border-ink-100' : ''
                    }`}
                  >
                    <View className="w-10 h-10 rounded-xl bg-brand-50 items-center justify-center mr-3">
                      <Text className="text-xl">🥤</Text>
                    </View>
                    <View className="flex-1">
                      <Text
                        className={`text-base font-semibold ${
                          p.is_available ? 'text-ink-900' : 'text-ink-400'
                        }`}
                      >
                        {p.name_cn}
                      </Text>
                      <Text className="text-xs text-brand-600 mt-0.5">{formatRM(p.price)}</Text>
                    </View>
                    <Switch
                      value={p.is_available}
                      onValueChange={(next) => toggle.mutate({ id: p.id, next })}
                      trackColor={{ false: '#d4d4d4', true: '#52c41a' }}
                      thumbColor="#ffffff"
                    />
                  </View>
                ))}
              </View>
            </View>
          ))}
          <View className="h-8" />
        </ScrollView>
      )}
    </Screen>
  );
}
