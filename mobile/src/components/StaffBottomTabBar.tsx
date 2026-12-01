import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { AppIcon } from './AppIcon';

export type StaffTabType = 'appointments' | 'dashboard' | 'profile';

interface StaffBottomTabBarProps {
  currentTab: StaffTabType;
  onTabChange: (tab: StaffTabType) => void;
  pendingCount?: number;
}

export const StaffBottomTabBar: React.FC<StaffBottomTabBarProps> = ({
  currentTab,
  onTabChange,
  pendingCount = 0,
}) => {
  return (
    <View style={styles.container}>
      {/* Tab: Lịch làm việc */}
      <TouchableOpacity
        style={styles.tabButton}
        activeOpacity={0.8}
        onPress={() => onTabChange('appointments')}
      >
        <View style={styles.iconWrapper}>
          <AppIcon
            name="calendar"
            size={22}
            color={currentTab === 'appointments' ? '#38BDF8' : '#64748B'}
            focused={currentTab === 'appointments'}
          />
          {pendingCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{pendingCount > 9 ? '9+' : pendingCount}</Text>
            </View>
          )}
        </View>
        <Text
          style={[
            styles.tabLabel,
            currentTab === 'appointments' && styles.tabLabelActive,
          ]}
        >
          Lịch hẹn
        </Text>
      </TouchableOpacity>

      {/* Tab: Hiệu suất & Đánh giá */}
      <TouchableOpacity
        style={styles.tabButton}
        activeOpacity={0.8}
        onPress={() => onTabChange('dashboard')}
      >
        <View style={styles.iconWrapper}>
          <AppIcon
            name="star"
            size={22}
            color={currentTab === 'dashboard' ? '#38BDF8' : '#64748B'}
            focused={currentTab === 'dashboard'}
          />
        </View>
        <Text
          style={[
            styles.tabLabel,
            currentTab === 'dashboard' && styles.tabLabelActive,
          ]}
        >
          Hiệu suất
        </Text>
      </TouchableOpacity>

      {/* Tab: Hồ sơ nhân viên */}
      <TouchableOpacity
        style={styles.tabButton}
        activeOpacity={0.8}
        onPress={() => onTabChange('profile')}
      >
        <View style={styles.iconWrapper}>
          <AppIcon
            name="user"
            size={22}
            color={currentTab === 'profile' ? '#38BDF8' : '#64748B'}
            focused={currentTab === 'profile'}
          />
        </View>
        <Text
          style={[
            styles.tabLabel,
            currentTab === 'profile' && styles.tabLabelActive,
          ]}
        >
          Cá nhân
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    height: Platform.OS === 'ios' ? 76 : 64,
    backgroundColor: '#091322',
    borderTopWidth: 1,
    borderTopColor: '#172A45',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: Platform.OS === 'ios' ? 14 : 4,
    paddingTop: 6,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  iconWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 3,
  },
  tabLabelActive: {
    color: '#38BDF8',
    fontWeight: '700',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: '#EF4444',
    borderRadius: 9,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#091322',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
});
