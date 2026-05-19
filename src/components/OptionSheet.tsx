/**
 * OptionSheet — POS 点产品后选配料的弹窗
 *
 * 后端 /products?outlet_id=xxx 返回的 product 没有 options 字段（merchant 视图）
 * 我们用 V1 默认 7 个选项（甜度 4 + 冰量 3）— 跟顾客 App 显示的一致
 */

import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, View, Text } from 'react-native';
import { Button } from './Button';
import { formatRM, type MerchantProduct } from '../api/merchant';

const DEFAULT_OPTIONS = {
  sweetness: ['正常糖', '少糖', '半糖', '无糖'],
  ice: ['正常冰', '少冰', '去冰'],
};

const TYPE_LABEL: Record<string, string> = { sweetness: '甜度', ice: '冰量' };

interface Props {
  product: MerchantProduct | null;
  visible: boolean;
  onClose: () => void;
  onConfirm: (params: {
    quantity: number;
    customizations: Record<string, string>;
    customizations_label: string;
  }) => void;
}

export function OptionSheet({ product, visible, onClose, onConfirm }: Props) {
  const [quantity, setQuantity] = useState(1);
  const [selected, setSelected] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!visible) return;
    setQuantity(1);
    setSelected({ sweetness: DEFAULT_OPTIONS.sweetness[0], ice: DEFAULT_OPTIONS.ice[0] });
  }, [visible]);

  const unitPrice = useMemo(() => parseFloat(product?.price ?? '0'), [product]);
  const totalPrice = unitPrice * quantity;

  if (!product) return null;

  const handleConfirm = () => {
    const label = [selected.sweetness, selected.ice].filter(Boolean).join(' / ');
    onConfirm({
      quantity,
      customizations: selected,
      customizations_label: label,
    });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable onPress={onClose} className="flex-1 bg-black/50 justify-end">
        <View onStartShouldSetResponder={() => true}>
          <View className="bg-white rounded-t-3xl pb-8">
            <View className="items-center pt-3 pb-1">
              <View className="w-12 h-1 rounded-full bg-ink-200" />
            </View>

            <View className="px-5 pt-3 pb-3 flex-row items-start justify-between">
              <Text className="text-xl font-bold text-ink-900 flex-1 pr-4">{product.name_cn}</Text>
              <Text className="text-xl font-bold text-brand-600">{formatRM(product.price)}</Text>
            </View>

            <View className="px-5">
              {(['sweetness', 'ice'] as const).map((type) => (
                <View key={type} className="mb-4">
                  <Text className="text-sm font-bold text-ink-900 mb-2">{TYPE_LABEL[type]}</Text>
                  <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                    {DEFAULT_OPTIONS[type].map((opt) => {
                      const active = selected[type] === opt;
                      return (
                        <Pressable
                          key={opt}
                          onPress={() => setSelected((s) => ({ ...s, [type]: opt }))}
                          className={`px-4 py-2 rounded-full border ${
                            active ? 'bg-brand-500 border-brand-500' : 'bg-white border-ink-200'
                          }`}
                        >
                          <Text className={`text-sm ${active ? 'text-white font-semibold' : 'text-ink-700'}`}>
                            {opt}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>

            <View className="px-4 pt-2 flex-row items-center">
              <View className="flex-row items-center bg-ink-100 rounded-full mr-3">
                <Pressable
                  onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-10 h-10 items-center justify-center"
                  hitSlop={4}
                >
                  <Text className="text-xl text-ink-700">−</Text>
                </Pressable>
                <Text className="text-base font-bold text-ink-900 w-6 text-center">{quantity}</Text>
                <Pressable
                  onPress={() => setQuantity((q) => Math.min(20, q + 1))}
                  className="w-10 h-10 items-center justify-center"
                  hitSlop={4}
                >
                  <Text className="text-xl text-ink-700">+</Text>
                </Pressable>
              </View>

              <Pressable
                onPress={handleConfirm}
                className="flex-1 bg-brand-500 active:bg-brand-600 rounded-full py-3 flex-row items-center justify-center"
              >
                <Text className="text-white font-bold text-base">
                  加入订单 · {formatRM(totalPrice)}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}
