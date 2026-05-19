import { View, Text, ScrollView, Pressable, Alert, Image } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../../src/components/Screen';
import { Button } from '../../src/components/Button';
import { useAuthStore } from '../../src/store/auth';
import { usePrintersStore } from '../../src/store/printers';

const ROLE_LABEL: Record<string, string> = {
  owner: '老板',
  manager: '店长',
  staff: '员工',
};

export default function MeScreen() {
  const { staff, signOut } = useAuthStore();

  const handleSignOut = () => {
    Alert.alert('确认登出？', '登出后需要重新输入手机号和 PIN', [
      { text: '取消', style: 'cancel' },
      { text: '登出', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  return (
    <Screen bg="bg-ink-50">
      <View className="px-5 pt-2 pb-3 bg-white border-b border-ink-100">
        <Text className="text-2xl font-bold text-ink-900">我的</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 12 }}>
        {/* 员工信息卡 */}
        <View className="p-5 rounded-3xl bg-brand-500">
          <View className="flex-row items-center">
            <View className="w-16 h-16 rounded-full bg-white items-center justify-center mr-4 overflow-hidden">
              <Image
                source={require('../../assets/logo.png')}
                style={{ width: 64, height: 64 }}
                resizeMode="contain"
              />
            </View>
            <View>
              <Text className="text-white text-xl font-bold">{staff?.name ?? '员工'}</Text>
              <Text className="text-white/80 text-sm mt-1">
                {ROLE_LABEL[staff?.role ?? 'staff'] ?? staff?.role}
              </Text>
            </View>
          </View>
        </View>

        {/* 设备 / 打印机 */}
        <View className="mt-3 bg-white rounded-2xl overflow-hidden">
          <Row
            icon="🖨️"
            label="打印机设置"
            subtitle="蓝牙连接前台 / 后厨打印机"
            onPress={() => router.push('/printers')}
          />
        </View>

        {/* 帮助 */}
        <View className="mt-3 bg-white rounded-2xl overflow-hidden">
          <Row
            icon="❓"
            label="操作流程提醒"
            onPress={() =>
              Alert.alert(
                '日常流程',
                [
                  '1. 早上：登录 → 主面板 → "开档"',
                  '2. 接单：订单 Tab，新单进来会震动',
                  '3. 制作：点 "开始制作"',
                  '4. 做好：点 "通知取餐"，顾客会收到推送',
                  '5. 收到：点 "完成"',
                  '6. 收摊：主面板 → "收摊"',
                ].join('\n\n'),
                [{ text: '知道了' }],
              )
            }
          />
          <Divider />
          <Row
            icon="🚧"
            label="原料不够了？"
            onPress={() =>
              Alert.alert('原料不够', '到"产品"Tab，把对应产品的开关关掉即可临时下架。')
            }
          />
          <Divider />
          <Row icon="ℹ️" label="关于" subtitle="爱我果饮 商家端 v1.0.0" />
        </View>

        {/* 登出 */}
        <View className="mt-6">
          <Button variant="ghost" fullWidth onPress={handleSignOut}>
            登出
          </Button>
        </View>

        <Text className="text-center text-xs text-ink-400 mt-6">
          爱我果饮 · UTAR · 一步一脚印
        </Text>
      </ScrollView>
    </Screen>
  );
}

function Row({
  icon,
  label,
  subtitle,
  onPress,
}: {
  icon: string;
  label: string;
  subtitle?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className={`flex-row items-center px-4 py-3.5 ${onPress ? 'active:bg-ink-50' : ''}`}
    >
      <Text className="text-xl mr-3">{icon}</Text>
      <View className="flex-1">
        <Text className="text-base text-ink-900">{label}</Text>
        {subtitle ? <Text className="text-xs text-ink-400 mt-0.5">{subtitle}</Text> : null}
      </View>
      {onPress && <Text className="text-ink-300 text-lg">›</Text>}
    </Pressable>
  );
}

function Divider() {
  return <View className="h-px bg-ink-100 ml-12" />;
}
