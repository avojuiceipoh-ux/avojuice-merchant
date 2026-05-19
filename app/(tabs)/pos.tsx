import { useMemo, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Screen } from '../../src/components/Screen';
import { Button } from '../../src/components/Button';
import { OptionSheet } from '../../src/components/OptionSheet';
import { ChargeSheet } from '../../src/components/ChargeSheet';
import {
  merchantApi,
  formatRM,
  type MerchantProduct,
} from '../../src/api/merchant';
import { DEFAULT_OUTLET_ID } from '../../src/lib/env';
import { useTicketStore, type TicketItem } from '../../src/store/ticket';

export default function PosScreen() {
  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);
  const [sheetProduct, setSheetProduct] = useState<MerchantProduct | null>(null);
  const [chargeOpen, setChargeOpen] = useState(false);

  const items = useTicketStore((s) => s.items);
  const total = useTicketStore((s) => s.total());
  const count = useTicketStore((s) => s.count());
  const add = useTicketStore((s) => s.add);
  const increment = useTicketStore((s) => s.increment);
  const decrement = useTicketStore((s) => s.decrement);
  const clear = useTicketStore((s) => s.clear);

  const { data, isLoading } = useQuery({
    queryKey: ['merchant-products'],
    queryFn: () => merchantApi.listProducts(DEFAULT_OUTLET_ID),
  });

  const categories = data?.categories ?? [];
  const currentCategoryId = activeCategoryId ?? categories[0]?.id ?? null;
  const currentProducts = useMemo(() => {
    const c = categories.find((cat) => cat.id === currentCategoryId);
    return c?.products.filter((p) => p.is_available) ?? [];
  }, [categories, currentCategoryId]);

  const handlePickProduct = (p: MerchantProduct) => {
    console.log('[POS] picked product:', p.name_cn, p.id);
    setSheetProduct(p);
  };

  const handleConfirmOption = (params: {
    quantity: number;
    customizations: Record<string, string>;
    customizations_label: string;
  }) => {
    if (!sheetProduct) return;
    const lineId = `${sheetProduct.id}__${Object.values(params.customizations).join('_')}`;
    const ticketItem: TicketItem = {
      line_id: lineId,
      product_id: sheetProduct.id,
      product_name: sheetProduct.name_cn,
      unit_price: parseFloat(sheetProduct.price),
      quantity: params.quantity,
      customizations: params.customizations,
      customizations_label: params.customizations_label,
    };
    add(ticketItem);
    setSheetProduct(null);
  };

  const handleClearTicket = () => {
    if (items.length === 0) return;
    Alert.alert('清空订单？', '当前 Ticket 里所有商品将移除', [
      { text: '取消', style: 'cancel' },
      { text: '清空', style: 'destructive', onPress: () => clear() },
    ]);
  };

  return (
    <Screen bg="bg-ink-50">
      <View className="flex-1 flex-row">
        {/* ─── 左侧主区：分类 + 产品 grid ──────────────── */}
        <View className="flex-1 bg-white">
          {/* 顶部 Header */}
          <View className="px-4 pt-2 pb-2 border-b border-ink-100">
            <Text className="text-xl font-bold text-ink-900">POS 点单</Text>
            <Text className="text-xs text-ink-500 mt-0.5">
              帮顾客现场点单 · 收款后即进订单队列
            </Text>
          </View>

          {/* 分类 tabs（横向滚动，紧凑版）— 用 inline style 避免 ScrollView 拉伸 */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f5f5f5' }}
            contentContainerStyle={{
              paddingHorizontal: 8,
              paddingVertical: 6,
              alignItems: 'center',
            }}
          >
            {categories.map((cat) => {
              const active = cat.id === currentCategoryId;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setActiveCategoryId(cat.id)}
                  hitSlop={6}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 999,
                    marginRight: 6,
                    backgroundColor: active ? '#52c41a' : '#f5f5f5',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '600',
                      color: active ? '#fff' : '#404040',
                    }}
                  >
                    {cat.name_cn}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* 产品 grid — inline style 确保 Pressable 可点 */}
          {isLoading ? (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <ActivityIndicator size="large" color="#52c41a" />
            </View>
          ) : (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 6 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {currentProducts.map((p) => (
                  <Pressable
                    key={p.id}
                    onPress={() => handlePickProduct(p)}
                    style={({ pressed }) => ({
                      width: '33.333%',
                      padding: 4,
                      opacity: pressed ? 0.6 : 1,
                    })}
                  >
                    {/* 卡片整体固定 aspectRatio = 0.85（宽:高），所有卡片大小一致 */}
                    <View
                      style={{
                        aspectRatio: 0.85,
                        backgroundColor: '#fff',
                        borderWidth: 1,
                        borderColor: '#f5f5f5',
                        borderRadius: 16,
                        padding: 8,
                        justifyContent: 'space-between',
                      }}
                    >
                      {/* 图片区：占上半部分，正方形 */}
                      <View
                        style={{
                          flex: 1,
                          borderRadius: 12,
                          backgroundColor: '#f6ffed',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text style={{ fontSize: 32 }}>🥤</Text>
                      </View>
                      {/* 文字区：固定高度，单行截断 */}
                      <View style={{ marginTop: 6, height: 36, justifyContent: 'space-between' }}>
                        <Text
                          numberOfLines={1}
                          style={{ fontSize: 12, fontWeight: '600', color: '#171717' }}
                        >
                          {p.name_cn}
                        </Text>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#389e0d' }}>
                          {formatRM(p.price)}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                ))}
              </View>
              {currentProducts.length === 0 && (
                <View style={{ paddingVertical: 60, alignItems: 'center' }}>
                  <Text style={{ fontSize: 36, marginBottom: 8 }}>🌱</Text>
                  <Text style={{ color: '#a3a3a3' }}>该分类暂无上架产品</Text>
                </View>
              )}
            </ScrollView>
          )}
        </View>

        {/* ─── 右侧 Ticket（购物车）─────────────────────── */}
        <View className="w-72 bg-ink-50 border-l border-ink-200">
          <View className="px-4 py-2 bg-white border-b border-ink-100 flex-row items-center justify-between">
            <View>
              <Text className="text-base font-bold text-ink-900">Ticket</Text>
              <Text className="text-xs text-ink-500">{count} 杯</Text>
            </View>
            {items.length > 0 && (
              <Pressable onPress={handleClearTicket} hitSlop={6}>
                <Text className="text-xs text-red-500">清空</Text>
              </Pressable>
            )}
          </View>

          <ScrollView className="flex-1" contentContainerStyle={{ padding: 8 }}>
            {items.length === 0 ? (
              <View className="items-center py-12">
                <Text className="text-4xl mb-2">🛒</Text>
                <Text className="text-ink-400 text-sm">点左侧产品加入订单</Text>
              </View>
            ) : (
              items.map((it) => (
                <View key={it.line_id} className="bg-white rounded-2xl p-3 mb-2">
                  <View className="flex-row justify-between mb-1">
                    <Text className="text-sm font-semibold text-ink-900 flex-1" numberOfLines={1}>
                      {it.product_name}
                    </Text>
                    <Text className="text-sm font-bold text-brand-600 ml-2">
                      {formatRM(it.unit_price * it.quantity)}
                    </Text>
                  </View>
                  {it.customizations_label ? (
                    <Text className="text-xs text-ink-500 mb-2">{it.customizations_label}</Text>
                  ) : null}
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs text-ink-500">{formatRM(it.unit_price)} / 杯</Text>
                    <View className="flex-row items-center bg-ink-100 rounded-full">
                      <Pressable
                        onPress={() => decrement(it.line_id)}
                        className="w-7 h-7 items-center justify-center"
                        hitSlop={4}
                      >
                        <Text className="text-base text-ink-700">−</Text>
                      </Pressable>
                      <Text className="text-sm font-bold text-ink-900 w-5 text-center">
                        {it.quantity}
                      </Text>
                      <Pressable
                        onPress={() => increment(it.line_id)}
                        className="w-7 h-7 items-center justify-center"
                        hitSlop={4}
                      >
                        <Text className="text-base text-ink-700">+</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ))
            )}
          </ScrollView>

          {/* 底部 CHARGE 区 */}
          <View className="bg-white border-t border-ink-100 px-3 pt-3 pb-4">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-xs text-ink-500">合计</Text>
              <Text className="text-2xl font-bold text-brand-600">{formatRM(total)}</Text>
            </View>
            <Button
              fullWidth
              size="lg"
              disabled={items.length === 0}
              onPress={() => setChargeOpen(true)}
            >
              收 款
            </Button>
          </View>
        </View>
      </View>

      {/* 弹窗 */}
      <OptionSheet
        product={sheetProduct}
        visible={!!sheetProduct}
        onClose={() => setSheetProduct(null)}
        onConfirm={handleConfirmOption}
      />
      <ChargeSheet
        visible={chargeOpen}
        onClose={() => setChargeOpen(false)}
        onSuccess={(pickupCode) => {
          setChargeOpen(false);
          Alert.alert(
            '✅ 收款成功',
            `取餐码：${pickupCode}\n订单已进入制作队列`,
            [{ text: '继续接单' }],
          );
        }}
      />
    </Screen>
  );
}
