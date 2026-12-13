import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon, IconName } from '../../components/AppIcon';

export type AdminTabType =
  | 'dashboard'
  | 'appointments'
  | 'schedules'
  | 'invoices'
  | 'customers'
  | 'staffs'
  | 'hairstyles'
  | 'services'
  | 'skills'
  | 'reviews';

interface AdminBottomTabBarProps {
  currentTab: AdminTabType;
  onTabChange: (tab: AdminTabType) => void;
}

const ADMIN_TABS: Array<{ key: AdminTabType; label: string; icon: IconName }> = [
  { key: 'dashboard', label: 'Thống kê', icon: 'chart' },
  { key: 'appointments', label: 'Lịch hẹn', icon: 'calendar' },
  { key: 'schedules', label: 'Lịch làm', icon: 'clock' },
  { key: 'invoices', label: 'Hóa đơn', icon: 'receipt' },
  { key: 'customers', label: 'Khách hàng', icon: 'users' },
];

export const AdminBottomTabBar: React.FC<AdminBottomTabBarProps> = ({
  currentTab,
  onTabChange,
}) => {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 8);

  return (
    <View style={[styles.container, { paddingBottom: bottomPadding }]}>
      {ADMIN_TABS.map((tab) => {
        const active = currentTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tabItem}
            onPress={() => onTabChange(tab.key)}
            activeOpacity={0.75}
          >
            <View style={[styles.iconPill, active && styles.iconPillActive]}>
              <AppIcon
                name={tab.icon}
                size={19}
                color={active ? '#38BDF8' : '#64748B'}
                focused={active}
              />
            </View>
            <Text
              style={[styles.label, active && styles.labelActive]}
              numberOfLines={1}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#0A1325',
    borderTopWidth: 1,
    borderTopColor: '#172844',
    paddingTop: 8,
    paddingHorizontal: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  iconPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  iconPillActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
  },
  label: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '600',
  },
  labelActive: {
    color: '#38BDF8',
    fontWeight: '700',
  },
});
