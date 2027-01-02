import { Tabs } from 'expo-router';
import { tabScreenOptions, useProfileTabOptions, useTabScreenTheme } from '@/shared/ui';

const TAB_OPTIONS = {
  index: tabScreenOptions('Trang chủ', 'home-outline'),
  services: tabScreenOptions('Dịch vụ', 'color-filter-outline'),
  orders: tabScreenOptions('Đơn hàng', 'receipt-outline'),
  marketplace: tabScreenOptions('Chợ phim', 'pricetag-outline'),
  community: tabScreenOptions('Cộng đồng', 'people-outline'),
  ai: tabScreenOptions('AI', 'sparkles-outline', null),
  expert: tabScreenOptions('Chuyên gia', 'sparkles-outline', null),
} as const;

export default function TabsLayout() {
  const screenOptions = useTabScreenTheme();
  const profileOptions = useProfileTabOptions();

  return (
    <Tabs detachInactiveScreens={false} screenOptions={screenOptions}>
      <Tabs.Screen name="index" options={TAB_OPTIONS.index} />
      <Tabs.Screen name="services" options={TAB_OPTIONS.services} />
      <Tabs.Screen name="orders" options={TAB_OPTIONS.orders} />
      <Tabs.Screen name="marketplace" options={TAB_OPTIONS.marketplace} />
      <Tabs.Screen name="community" options={TAB_OPTIONS.community} />
      <Tabs.Screen name="profile" options={profileOptions} />
      <Tabs.Screen name="ai" options={TAB_OPTIONS.ai} />
      <Tabs.Screen name="expert" options={TAB_OPTIONS.expert} />
    </Tabs>
  );
}
