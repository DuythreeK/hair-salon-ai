import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export type MainTabType = 'services' | 'hairstyles' | 'profile';

interface BottomTabBarProps {
  currentTab: MainTabType;
  onTabChange: (tab: MainTabType) => void;
}

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  currentTab,
  onTabChange,
}) => {
  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[
          styles.tabItem,
          currentTab === 'services' && styles.tabItemActive,
        ]}
        onPress={() => onTabChange('services')}
        activeOpacity={0.7}
      >
        <Text style={styles.tabIcon}>✂️</Text>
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
        <Text style={styles.tabIcon}>💇‍♀️</Text>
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
          currentTab === 'profile' && styles.tabItemActive,
        ]}
        onPress={() => onTabChange('profile')}
        activeOpacity={0.7}
      >
        <Text style={styles.tabIcon}>👤</Text>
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
    paddingHorizontal: 24,
    justifyContent: 'space-around',
    alignItems: 'center',
    height: 58,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    paddingHorizontal: 16,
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
