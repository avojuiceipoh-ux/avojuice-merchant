import { Redirect } from 'expo-router';
import { useAuthStore } from '../src/store/auth';

export default function Index() {
  const { hydrated, token } = useAuthStore();
  if (!hydrated) return null; // 启动那一瞬间不闪重定向
  return <Redirect href={token ? '/(tabs)/pos' : '/login'} />;
}
