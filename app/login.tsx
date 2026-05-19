import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../src/components/Screen';
import { Button } from '../src/components/Button';
import { merchantApi } from '../src/api/merchant';
import { useAuthStore } from '../src/store/auth';
import type { ApiError } from '../src/api/client';

export default function MerchantLogin() {
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const setAuth = useAuthStore((s) => s.setAuth);

  const handleSubmit = async () => {
    const fullPhone = phone.startsWith('+') ? phone : `+60${phone}`;
    if (phone.length < 9 || pin.length < 4) return;

    try {
      setLoading(true);
      const res = await merchantApi.login(fullPhone, pin);
      if (res.success && res.token && res.staff) {
        await setAuth(res.token, res.staff);
        router.replace('/(tabs)/pos');
      } else {
        Alert.alert('登录失败', '账号或 PIN 不正确');
      }
    } catch (err) {
      const apiErr = err as ApiError;
      Alert.alert('登录失败', apiErr.message || '请检查账号 / PIN');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen bg="bg-brand-50">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 items-center justify-center px-6"
      >
        <View className="w-full max-w-md p-8 bg-white rounded-3xl">
          {/* Logo + 标题 */}
          <View className="items-center mb-6">
            <Image
              source={require('../assets/logo.png')}
              style={{ width: 80, height: 80 }}
              resizeMode="contain"
            />
            <Text className="text-xl font-bold text-brand-600 mt-2">爱我果饮</Text>
            <Text className="text-sm text-ink-500 mt-0.5">商家操作端</Text>
          </View>

          {/* 手机号 */}
          <Text className="text-sm font-semibold text-ink-700 mb-2">员工手机号</Text>
          <View className="flex-row items-center rounded-2xl border-2 border-ink-200 px-4 mb-4">
            <Text className="text-base text-ink-700 mr-2">+60</Text>
            <TextInput
              value={phone}
              onChangeText={(t) => setPhone(t.replace(/[^0-9]/g, ''))}
              placeholder="123456789"
              placeholderTextColor="#a3a3a3"
              keyboardType="phone-pad"
              className="flex-1 text-base text-ink-900 py-3"
              maxLength={10}
              autoFocus
            />
          </View>

          {/* PIN */}
          <Text className="text-sm font-semibold text-ink-700 mb-2">PIN 码</Text>
          <View className="rounded-2xl border-2 border-ink-200 px-4 mb-2">
            <TextInput
              value={pin}
              onChangeText={(t) => setPin(t.replace(/[^0-9]/g, '').slice(0, 6))}
              placeholder="4-6 位数字"
              placeholderTextColor="#a3a3a3"
              keyboardType="number-pad"
              secureTextEntry
              className="text-base text-ink-900 py-3"
              maxLength={6}
            />
          </View>

          <Text className="text-xs text-ink-400 mb-6">
            老板默认账号：+60123456789 / 888888
          </Text>

          <Button
            fullWidth
            size="lg"
            disabled={phone.length < 9 || pin.length < 4}
            loading={loading}
            onPress={handleSubmit}
          >
            登 录 开 档
          </Button>
        </View>

        <Text className="text-xs text-ink-400 mt-6">爱我果饮 Avo Juice · 商家端 v1.0</Text>
      </KeyboardAvoidingView>
    </Screen>
  );
}
