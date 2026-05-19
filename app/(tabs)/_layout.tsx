import { Tabs } from 'expo-router';
import { Text } from 'react-native';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#52c41a',
        tabBarInactiveTintColor: '#737373',
        tabBarStyle: {
          borderTopWidth: 0.5,
          borderTopColor: '#e5e5e5',
          height: 84,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="pos"
        options={{
          title: 'POS 点单',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 22 }}>🧾</Text>,
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: '订单',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 22 }}>📋</Text>,
        }}
      />
      <Tabs.Screen
        name="dashboard"
        options={{
          title: '主面板',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 22 }}>📊</Text>,
        }}
      />
      <Tabs.Screen
        name="products"
        options={{
          title: '产品',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 22 }}>🥤</Text>,
        }}
      />
      <Tabs.Screen
        name="me"
        options={{
          title: '我的',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 22 }}>👤</Text>,
        }}
      />
    </Tabs>
  );
}
