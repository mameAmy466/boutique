import { Tabs } from 'expo-router/tabs';
import { Platform, type ColorValue } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors } from '../../lib/theme';
import type { IconName } from '../../components/ui';

function tabIcon(name: IconName, active: IconName) {
  return function TabIcon({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) {
    return <Ionicons name={focused ? active : name} size={size} color={color as string} />;
  };
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: '#8a9592',
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarStyle: { borderTopColor: colors.border, ...(Platform.OS === 'web' ? { height: 64, paddingBottom: 8 } : null) },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontWeight: '800', fontSize: 20 },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Accueil', tabBarIcon: tabIcon('home-outline', 'home') }} />
      <Tabs.Screen name="vendre" options={{ title: 'Vendre', tabBarIcon: tabIcon('cart-outline', 'cart') }} />
      <Tabs.Screen name="ventes" options={{ title: 'Ventes', tabBarIcon: tabIcon('receipt-outline', 'receipt') }} />
      <Tabs.Screen name="stock" options={{ title: 'Stock', tabBarIcon: tabIcon('cube-outline', 'cube') }} />
      <Tabs.Screen name="caisse" options={{ title: 'Caisse', tabBarIcon: tabIcon('wallet-outline', 'wallet') }} />
    </Tabs>
  );
}
