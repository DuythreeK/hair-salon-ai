import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { HairFilterTabs } from '../components/HairFilterTabs';
import { HairStyleCard } from '../components/HairStyleCard';
import { FloatingBookingButton } from '../components/FloatingBookingButton';
import { HAIR_FILTER_TABS, MOCK_HAIRSTYLES } from '../services/mockHairstyles';
import { HairStyleFilter, HairStyleItem } from '../types/hairstyle';
import { useToast } from '../components/Toast';

interface HairStylesScreenProps {
  onSelectHairStyle: (item: HairStyleItem) => void;
  onTryAI: (item: HairStyleItem) => void;
  onBookPress?: () => void;
  onMenuPress?: () => void;
}

export const HairStylesScreen: React.FC<HairStylesScreenProps> = ({
  onSelectHairStyle,
  onTryAI,
  onBookPress,
  onMenuPress,
}) => {
  const toast = useToast();
  const [selectedFilter, setSelectedFilter] = useState<HairStyleFilter>('all');

  const filteredHairStyles = useMemo(() => {
    return MOCK_HAIRSTYLES.filter((item) => {
      switch (selectedFilter) {
        case 'female':
          return item.genderCategory === 'FEMALE';
        case 'male':
          return item.genderCategory === 'MALE';
        case 'long':
          return item.lengthCategory === 'LONG';
        case 'short':
          return item.lengthCategory === 'SHORT';
        case 'all':
        default:
          return true;
      }
    });
  }, [selectedFilter]);

  const renderHeader = () => (
    <View style={styles.headerWrapper}>
      {/* Top Navigation */}
      <View style={styles.navBar}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onMenuPress || (() => toast.info('Mở thanh điều hướng Salon', 'Menu'))}
          activeOpacity={0.7}
        >
          <View style={styles.hamburger}>
            <View style={styles.hamburgerLine} />
            <View style={[styles.hamburgerLine, { width: 14 }]} />
            <View style={styles.hamburgerLine} />
          </View>
        </TouchableOpacity>

        <Text style={styles.navTitle}>Kiểu tóc</Text>

        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => toast.info('Bạn có 1 thông báo mới từ salon!', 'Thông báo')}
          activeOpacity={0.7}
        >
          <Text style={styles.bellIcon}>🔔</Text>
          <View style={styles.notificationBadge} />
        </TouchableOpacity>
      </View>

      {/* Screen Title & Subtitle */}
      <View style={styles.titleSection}>
        <Text style={styles.mainTitle}>Danh sách kiểu tóc</Text>
        <Text style={styles.subtitle}>
          Khám phá xu hướng và thử ngay bằng AI
        </Text>
      </View>

      {/* Filter Tabs */}
      <HairFilterTabs
        tabs={HAIR_FILTER_TABS}
        selectedTab={selectedFilter}
        onSelectTab={(tab) => setSelectedFilter(tab)}
      />
    </View>
  );

  return (
    <View style={styles.safeArea}>
      <StatusBar barStyle="light-content" />

      <View style={styles.container}>
        <FlatList
          data={filteredHairStyles}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={renderHeader}
          renderItem={({ item }) => (
            <HairStyleCard
              item={item}
              onPressDetail={onSelectHairStyle}
              onPressTryAI={onTryAI}
            />
          )}
        />

        {/* Floating Action Button */}
        <FloatingBookingButton
          onPress={
            onBookPress ||
            (() =>
              toast.info(
                'Đặt lịch hẹn nhanh',
                'Đặt lịch hẹn nhanh',
              ))
          }
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0A1325',
  },
  container: {
    flex: 1,
    backgroundColor: '#0A1325',
  },
  headerWrapper: {
    paddingTop: 8,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 16,
    height: 48,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#13233C',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1D304E',
  },
  hamburger: {
    width: 18,
    height: 14,
    justifyContent: 'space-between',
  },
  hamburgerLine: {
    width: 18,
    height: 2.2,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
  },
  navTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  bellIcon: {
    fontSize: 17,
  },
  notificationBadge: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
    borderColor: '#13233C',
  },
  titleSection: {
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  mainTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  subtitle: {
    fontSize: 13.5,
    color: '#8E9CAE',
    marginTop: 5,
    fontWeight: '400',
  },
  listContent: {
    paddingBottom: 80,
  },
  columnWrapper: {
    paddingHorizontal: 16,
    gap: 12,
    justifyContent: 'space-between',
  },
});
