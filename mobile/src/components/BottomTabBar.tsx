import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from './AppIcon';

export type MainTabType = 'home' | 'services' | 'hairstyles' | 'booking' | 'profile';

interface BottomTabBarProps {
  currentTab: MainTabType;
  onTabChange: (tab: MainTabType) => void;
}

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  currentTab,
  onTabChange,
}) => {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 6);

  return (
    <View style={[styles.container, { paddingBottom: bottomInset, height: 56 + bottomInset }]}>
      <TouchableOpacity
        style={[
          styles.tabItem,
          currentTab === 'home' && styles.tabItemActive,
        ]}
        onPress={() => onTabChange('home')}
        activeOpacity={0.7}
      >
        <AppIcon
          name="home"
          size={19}
          color={currentTab === 'home' ? '#38BDF8' : '#64748B'}
          focused={currentTab === 'home'}
        />
        <Text
          style={[
            styles.tabTitle,
            currentTab === 'home' && styles.tabTitleActive,
          ]}
        >
          Trang chủ
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.tabItem,
          currentTab === 'services' && styles.tabItemActive,
        ]}
        onPress={() => onTabChange('services')}
        activeOpacity={0.7}
      >
        <AppIcon
          name="scissors"
          size={19}
          color={currentTab === 'services' ? '#38BDF8' : '#64748B'}
          focused={currentTab === 'services'}
        />
        <Text
          style={[
            styles.tabTitle,
            currentTab === 'services' && styles.tabTitleActive,
          ]}
        >
          Dịch vụ
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.tabItem,
          currentTab === 'hairstyles' && styles.tabItemActive,
        ]}
        onPress={() => onTabChange('hairstyles')}
        activeOpacity={0.7}
      >
        <AppIcon
          name="sparkle"
          size={19}
          color={currentTab === 'hairstyles' ? '#38BDF8' : '#64748B'}
          focused={currentTab === 'hairstyles'}
        />
        <Text
          style={[
            styles.tabTitle,
            currentTab === 'hairstyles' && styles.tabTitleActive,
          ]}
        >
          Kiểu tóc
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.tabItem,
          currentTab === 'booking' && styles.tabItemActive,
        ]}
        onPress={() => onTabChange('booking')}
        activeOpacity={0.7}
      >
        <AppIcon
          name="calendar"
          size={19}
          color={currentTab === 'booking' ? '#38BDF8' : '#64748B'}
          focused={currentTab === 'booking'}
        />
        <Text
          style={[
            styles.tabTitle,
            currentTab === 'booking' && styles.tabTitleActive,
          ]}
        >
          Đặt lịch
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.tabItem,
          currentTab === 'profile' && styles.tabItemActive,
        ]}
        onPress={() => onTabChange('profile')}
        activeOpacity={0.7}
      >
        <AppIcon
          name="user"
          size={19}
          color={currentTab === 'profile' ? '#38BDF8' : '#64748B'}
          focused={currentTab === 'profile'}
        />
        <Text
          style={[
            styles.tabTitle,
            currentTab === 'profile' && styles.tabTitleActive,
          ]}
        >
          Tài khoản
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#0C172A',
    borderTopWidth: 1,
    borderTopColor: '#1A2944',
    paddingVertical: 8,
    paddingHorizontal: 14,
    justifyContent: 'space-around',
    alignItems: 'center',
    height: 58,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  tabItemActive: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
  },
  tabIcon: {
    fontSize: 18,
    marginBottom: 2,
  },
  tabTitle: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  tabTitleActive: {
    color: '#38BDF8',
    fontWeight: '800',
  },
});
