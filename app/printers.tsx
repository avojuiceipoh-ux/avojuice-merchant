/**
 * Printers Setup Page — 商家端「设置 → 打印机」
 *
 * 功能：
 * 1. 扫描已配对的蓝牙设备
 * 2. 给前台/后厨各绑一台
 * 3. 测试打印
 * 4. 自动重连
 */

import { useEffect, useState } from 'react';
import {
  View, Text, Pressable, ScrollView, ActivityIndicator,
  Alert, RefreshControl, Modal,
} from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../src/components/Screen';
import { Button } from '../src/components/Button';
import { PrinterManager, type PrinterRole, type PrinterConfig } from '../src/lib/printers/PrinterManager';
import { buildTestTicket } from '../src/lib/printers/receipt-builder';
import { usePrintersStore } from '../src/store/printers';

const ROLE_META: Record<PrinterRole, { label: string; emoji: string; subtitle: string }> = {
  cashier: { label: '前台收据机', emoji: '🧾', subtitle: '打顾客小票' },
  kitchen: { label: '后厨制作机', emoji: '👨‍🍳', subtitle: '打制作单（师傅看）' },
};

export default function PrintersScreen() {
  const { configs, hydrated, hydrate, setPrinter, removePrinter } = usePrintersStore();
  const [paired, setPaired] = useState<{ address: string; name: string }[]>([]);
  const [scanning, setScanning] = useState(false);
  const [pickerRole, setPickerRole] = useState<PrinterRole | null>(null);
  const [testing, setTesting] = useState<PrinterRole | null>(null);

  useEffect(() => { hydrate() }, []);

  // 启动时自动重连已配置的打印机
  useEffect(() => {
    if (!hydrated) return;
    const list = [configs.cashier, configs.kitchen].filter(Boolean) as PrinterConfig[];
    if (list.length > 0) {
      PrinterManager.connectAll(list).catch(() => {});
    }
  }, [hydrated, configs.cashier?.device_address, configs.kitchen?.device_address]);

  const scan = async () => {
    setScanning(true);
    const ok = await PrinterManager.requestPermissions();
    if (!ok) {
      Alert.alert('权限被拒', '需要蓝牙权限才能扫描打印机');
      setScanning(false);
      return;
    }
    const devices = await PrinterManager.listPairedDevices();
    setPaired(devices);
    setScanning(false);
    if (devices.length === 0) {
      Alert.alert(
        '未发现已配对的打印机',
        '请先到手机的「设置 → 蓝牙」里把打印机配对一次，再回来这里。',
      );
    }
  };

  useEffect(() => { if (hydrated) scan() }, [hydrated]);

  const pickDevice = (role: PrinterRole) => setPickerRole(role);

  const confirmDevice = async (address: string, name: string, width: 58 | 80) => {
    if (!pickerRole) return;
    const config: PrinterConfig = { role: pickerRole, device_address: address, device_name: name, width_mm: width };
    setPickerRole(null);
    const ok = await PrinterManager.register(config);
    await setPrinter(config);
    if (ok) Alert.alert('✅ 配置成功', `${ROLE_META[pickerRole].label}已连接`);
    else Alert.alert('⚠️ 已保存配置', '但连接失败，请检查打印机是否开机');
  };

  const testPrint = async (role: PrinterRole) => {
    const cfg = configs[role];
    if (!cfg) return;
    setTesting(role);
    try {
      // 先确保连接
      const status = PrinterManager.getStatus(role);
      if (!status?.connected) {
        await PrinterManager.register(cfg);
      }
      const payload = await buildTestTicket(role, cfg.width_mm);
      const ok = await PrinterManager.print(role, payload);
      if (ok) Alert.alert('✅ 已发送', '打印机会输出测试小票');
      else Alert.alert('❌ 打印失败', '请检查打印机是否开机 + 有纸');
    } catch (e: any) {
      Alert.alert('打印失败', e?.message ?? '未知错误');
    } finally {
      setTesting(null);
    }
  };

  const unbind = async (role: PrinterRole) => {
    Alert.alert('解绑打印机？', `${ROLE_META[role].label}的配置将被清空`, [
      { text: '取消', style: 'cancel' },
      {
        text: '解绑', style: 'destructive', onPress: async () => {
          await PrinterManager.disconnect(role);
          await removePrinter(role);
        },
      },
    ]);
  };

  return (
    <Screen bg="bg-ink-50">
      {/* Header */}
      <View className="px-5 pt-2 pb-3 bg-white border-b border-ink-100 flex-row items-center justify-between">
        <Pressable onPress={() => router.back()} hitSlop={6}>
          <Text className="text-2xl text-ink-700">‹</Text>
        </Pressable>
        <Text className="text-lg font-bold text-ink-900">打印机设置</Text>
        <Pressable onPress={scan} hitSlop={6}>
          <Text className="text-base text-brand-600">{scanning ? '...' : '🔄'}</Text>
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 12 }}
        refreshControl={<RefreshControl refreshing={scanning} onRefresh={scan} tintColor="#52c41a" />}
      >
        {/* 配对说明 */}
        <View className="p-4 bg-amber-50 rounded-2xl mb-3">
          <Text className="text-sm font-bold text-amber-900 mb-1">📡 配对步骤</Text>
          <Text className="text-xs text-amber-800 leading-5">
            1. 打开打印机电源{'\n'}
            2. 手机「设置 → 蓝牙」找到打印机，点击配对（输入 PIN 一般是 0000 或 1234）{'\n'}
            3. 回到这个页面 → 点下方"选择打印机"绑定角色
          </Text>
        </View>

        {/* 两个角色卡 */}
        {(['cashier', 'kitchen'] as PrinterRole[]).map((role) => {
          const cfg = configs[role];
          const status = PrinterManager.getStatus(role);
          const meta = ROLE_META[role];

          return (
            <View key={role} className="mb-3 p-4 bg-white rounded-2xl">
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-row items-center">
                  <Text className="text-3xl mr-3">{meta.emoji}</Text>
                  <View>
                    <Text className="text-base font-bold text-ink-900">{meta.label}</Text>
                    <Text className="text-xs text-ink-500">{meta.subtitle}</Text>
                  </View>
                </View>
                {cfg && (
                  <View className={`px-2 py-1 rounded-full ${status?.connected ? 'bg-brand-50' : 'bg-red-50'}`}>
                    <Text className={`text-xs font-semibold ${status?.connected ? 'text-brand-700' : 'text-red-600'}`}>
                      {status?.connected ? '● 已连接' : '○ 离线'}
                    </Text>
                  </View>
                )}
              </View>

              {cfg ? (
                <>
                  <View className="bg-ink-50 rounded-xl p-3 mb-3">
                    <Text className="text-sm font-medium text-ink-900">{cfg.device_name}</Text>
                    <Text className="text-xs text-ink-500 mt-1">{cfg.device_address}</Text>
                    <Text className="text-xs text-ink-500 mt-1">纸宽：{cfg.width_mm}mm</Text>
                  </View>
                  <View className="flex-row" style={{ gap: 8 }}>
                    <View className="flex-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        fullWidth
                        loading={testing === role}
                        onPress={() => testPrint(role)}
                      >
                        测试打印
                      </Button>
                    </View>
                    <View className="flex-1">
                      <Button size="sm" variant="ghost" fullWidth onPress={() => pickDevice(role)}>
                        换设备
                      </Button>
                    </View>
                    <Pressable
                      onPress={() => unbind(role)}
                      className="px-3 py-2 rounded-2xl bg-red-50 active:bg-red-100 items-center justify-center"
                    >
                      <Text className="text-xs text-red-600 font-semibold">解绑</Text>
                    </Pressable>
                  </View>
                </>
              ) : (
                <Button onPress={() => pickDevice(role)} fullWidth>
                  选择打印机
                </Button>
              )}
            </View>
          );
        })}

        {/* 已配对设备数显示 */}
        <Text className="text-xs text-ink-400 text-center mt-2">
          已配对的蓝牙设备：{paired.length} 个 ·{' '}
          <Text className="text-brand-600">点右上 🔄 重新扫描</Text>
        </Text>
      </ScrollView>

      {/* 选设备弹窗 */}
      <DevicePickerModal
        visible={!!pickerRole}
        role={pickerRole}
        devices={paired}
        onClose={() => setPickerRole(null)}
        onPick={confirmDevice}
      />
    </Screen>
  );
}

// ─── Device Picker Modal ───────────────────────────────
function DevicePickerModal({
  visible, role, devices, onClose, onPick,
}: {
  visible: boolean;
  role: PrinterRole | null;
  devices: { address: string; name: string }[];
  onClose: () => void;
  onPick: (address: string, name: string, width: 58 | 80) => void;
}) {
  const [pickedAddr, setPickedAddr] = useState<string | null>(null);
  const [pickedName, setPickedName] = useState<string>('');
  const [width, setWidth] = useState<58 | 80>(58);

  useEffect(() => {
    if (!visible) { setPickedAddr(null); setPickedName(''); setWidth(58); }
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable onPress={onClose} className="flex-1 bg-black/50 justify-end">
        <View onStartShouldSetResponder={() => true}>
          <View className="bg-white rounded-t-3xl pb-8 pt-4 max-h-[80%]">
            <View className="items-center mb-2">
              <View className="w-12 h-1 rounded-full bg-ink-200" />
            </View>
            <View className="px-5 pb-2">
              <Text className="text-xl font-bold text-ink-900">
                选择{role ? ROLE_META[role].label : '打印机'}
              </Text>
              <Text className="text-xs text-ink-500 mt-1">
                从已配对的蓝牙设备里选一台
              </Text>
            </View>

            <ScrollView className="px-3 max-h-72">
              {devices.length === 0 ? (
                <View className="items-center py-8">
                  <Text className="text-3xl mb-2">🔍</Text>
                  <Text className="text-ink-500">没有发现配对设备</Text>
                  <Text className="text-ink-400 text-xs mt-1">请先到手机系统蓝牙设置里配对</Text>
                </View>
              ) : (
                devices.map((d) => {
                  const active = pickedAddr === d.address;
                  return (
                    <Pressable
                      key={d.address}
                      onPress={() => { setPickedAddr(d.address); setPickedName(d.name) }}
                      className={`p-3 rounded-2xl mb-2 border-2 ${active ? 'bg-brand-50 border-brand-500' : 'border-ink-100'}`}
                    >
                      <View className="flex-row items-center justify-between">
                        <View className="flex-1">
                          <Text className="text-base font-semibold text-ink-900">{d.name}</Text>
                          <Text className="text-xs text-ink-500 mt-0.5">{d.address}</Text>
                        </View>
                        {active && (
                          <View className="w-6 h-6 rounded-full bg-brand-500 items-center justify-center">
                            <Text className="text-white text-xs font-bold">✓</Text>
                          </View>
                        )}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>

            {pickedAddr && (
              <View className="px-5 pt-3">
                <Text className="text-sm font-bold text-ink-900 mb-2">纸张宽度</Text>
                <View className="flex-row" style={{ gap: 8 }}>
                  {[58, 80].map((w) => (
                    <Pressable
                      key={w}
                      onPress={() => setWidth(w as 58 | 80)}
                      className={`flex-1 p-3 rounded-2xl border-2 ${width === w ? 'bg-brand-50 border-brand-500' : 'border-ink-100'}`}
                    >
                      <Text className={`text-center font-semibold ${width === w ? 'text-brand-700' : 'text-ink-700'}`}>
                        {w}mm
                      </Text>
                      <Text className="text-xs text-ink-500 text-center mt-0.5">
                        {w === 58 ? '小票常见' : '后厨常见'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            <View className="px-5 pt-4 flex-row" style={{ gap: 10 }}>
              <View className="flex-1">
                <Button variant="secondary" fullWidth onPress={onClose}>取消</Button>
              </View>
              <View className="flex-1">
                <Button
                  fullWidth
                  disabled={!pickedAddr}
                  onPress={() => { if (pickedAddr) onPick(pickedAddr, pickedName, width) }}
                >
                  确认绑定
                </Button>
              </View>
            </View>
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}
