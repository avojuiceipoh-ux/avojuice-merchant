/**
 * ChargeSheet — POS 结算弹窗
 * 员工选支付方式 → 后端创建订单 → 清空 Ticket → 显示取餐码
 */

import { useState } from 'react';
import { Modal, Pressable, View, Text, Alert, TextInput } from 'react-native';
import { Button } from './Button';
import { merchantApi, formatRM } from '../api/merchant';
import { useTicketStore } from '../store/ticket';
import { useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '../api/client';
import { printOrder } from '../lib/printers/printOrder';

type PayMethod = 'cash' | 'tng' | 'wallet';

const PAY_OPTIONS: { value: PayMethod; label: string; emoji: string }[] = [
  { value: 'cash', label: '现金', emoji: '💵' },
  { value: 'tng',  label: 'TnG / QR 扫码', emoji: '📱' },
];

interface Props {
  visible: boolean;
  onClose: () => void;
  onSuccess: (pickupCode: string) => void;
}

export function ChargeSheet({ visible, onClose, onSuccess }: Props) {
  const items = useTicketStore((s) => s.items);
  const notes = useTicketStore((s) => s.notes);
  const total = useTicketStore((s) => s.total());
  const clearTicket = useTicketStore((s) => s.clear);
  const setNotes = useTicketStore((s) => s.setNotes);

  const [payment, setPayment] = useState<PayMethod>('cash');
  const [submitting, setSubmitting] = useState(false);
  const qc = useQueryClient();

  const handleCharge = async () => {
    if (!items.length) return;
    try {
      setSubmitting(true);
      const res = await merchantApi.createPosOrder({
        items: items.map((i) => ({
          product_id: i.product_id,
          quantity: i.quantity,
          customizations: i.customizations,
        })),
        payment_method: payment,
        notes: notes.trim() || undefined,
      });
      // 自动打印（前台收据 + 后厨制作单）— 失败不阻塞订单流程
      const ticketItems = items.map((i) => ({
        name: i.product_name,
        quantity: i.quantity,
        unit_price: i.unit_price,
        customizations: i.customizations,
      }));
      printOrder({
        pickup_code: res.pickup_code,
        items: ticketItems,
        subtotal: total,
        total,
        payment_method: payment === 'cash' ? '现金' : payment === 'tng' ? 'TnG / QR' : '钱包',
        notes: notes.trim() || undefined,
      }).catch(() => {});

      clearTicket();
      qc.invalidateQueries({ queryKey: ['merchant-orders'] });
      qc.invalidateQueries({ queryKey: ['merchant-summary'] });
      onSuccess(res.pickup_code);
    } catch (err) {
      const apiErr = err as ApiError;
      Alert.alert('下单失败', apiErr.message || '请重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable onPress={onClose} className="flex-1 bg-black/50 justify-end">
        <View onStartShouldSetResponder={() => true}>
          <View className="bg-white rounded-t-3xl pb-8">
            <View className="items-center pt-3 pb-1">
              <View className="w-12 h-1 rounded-full bg-ink-200" />
            </View>

            <View className="px-5 pt-3 pb-2">
              <Text className="text-xl font-bold text-ink-900">结算</Text>
              <Text className="text-xs text-ink-500 mt-1">
                {items.length} 项 · 总共 {useTicketStore.getState().count()} 杯
              </Text>
            </View>

            <View className="mx-5 my-3 p-4 rounded-2xl bg-brand-50">
              <Text className="text-xs text-brand-700">应收</Text>
              <Text className="text-4xl font-bold text-brand-600 mt-1">{formatRM(total)}</Text>
            </View>

            <View className="px-5 mb-4">
              <Text className="text-sm font-bold text-ink-900 mb-2">支付方式</Text>
              <View className="flex-row" style={{ gap: 8 }}>
                {PAY_OPTIONS.map((p) => {
                  const active = payment === p.value;
                  return (
                    <Pressable
                      key={p.value}
                      onPress={() => setPayment(p.value)}
                      className={`flex-1 p-4 rounded-2xl border-2 ${
                        active ? 'bg-brand-50 border-brand-500' : 'bg-white border-ink-200'
                      }`}
                    >
                      <Text className="text-2xl text-center">{p.emoji}</Text>
                      <Text className="text-sm font-semibold text-center mt-1 text-ink-900">
                        {p.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View className="px-5 mb-4">
              <Text className="text-sm font-bold text-ink-900 mb-2">备注（可选）</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="例如：少冰、不加配料"
                placeholderTextColor="#a3a3a3"
                multiline
                maxLength={100}
                className="text-sm text-ink-900 border border-ink-200 rounded-2xl px-3 py-2 min-h-[50px]"
                style={{ textAlignVertical: 'top' }}
              />
            </View>

            <View className="px-5 flex-row" style={{ gap: 10 }}>
              <View className="flex-1">
                <Button variant="secondary" fullWidth onPress={onClose}>
                  取消
                </Button>
              </View>
              <View className="flex-1">
                <Button fullWidth loading={submitting} onPress={handleCharge}>
                  确认收款
                </Button>
              </View>
            </View>
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}
