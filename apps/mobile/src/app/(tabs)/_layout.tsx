import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { ProfilesProvider } from '@/lib/profiles';
import { colors } from '@/lib/theme';

const tab = (title: string, icon: keyof typeof Ionicons.glyphMap) => ({
  title,
  tabBarIcon: ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={icon} color={color as string} size={size} />,
});

export default function TabsLayout() {
  return (
    <ProfilesProvider>
      <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.violetText, tabBarInactiveTintColor: colors.muted }}>
        <Tabs.Screen name="index" options={tab('Home', 'home-outline')} />
        <Tabs.Screen name="people" options={tab('People', 'people-outline')} />
        <Tabs.Screen name="add" options={tab('Add', 'add-circle-outline')} />
        <Tabs.Screen name="history" options={tab('History', 'time-outline')} />
        <Tabs.Screen name="sharing" options={{ href: null, title: 'Family sharing' }} />
        <Tabs.Screen name="analytics" options={{ href: null, title: 'Trends' }} />
        <Tabs.Screen name="reports" options={tab('Reports', 'document-text-outline')} />
      </Tabs>
    </ProfilesProvider>
  );
}
