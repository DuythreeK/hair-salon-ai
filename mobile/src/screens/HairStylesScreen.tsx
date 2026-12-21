import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { HairFilterTabs } from '../components/HairFilterTabs';
import { HairStyleCard } from '../components/HairStyleCard';
import { FloatingBookingButton } from '../components/FloatingBookingButton';
import { AppIcon } from '../components/AppIcon';
import { HAIR_FILTER_TABS } from '../services/mockHairstyles';
import { fetchHairStylesApi } from '../services/aiTryOnApi';
import { HairStyleFilter, HairStyleItem } from '../types/hairstyle';
import { useToast } from '../components/Toast';

interface HairStylesScreenProps {
  onSelectHairStyle: (item: HairStyleItem) => void;
  onTryAI: (item: HairStyleItem) => void;
  onBookPress?: () => void;
  onMenuPress?: () => void;
  onNotificationPress?: () => void;
  hasUnreadNotifications?: boolean;
}

export const HairStylesScreen: React.FC<HairStylesScreenProps> = ({
  onSelectHairStyle,
  onTryAI,
  onBookPress,
  onMenuPress,
  onNotificationPress,
  hasUnreadNotifications = false,
}) => {
  const toast = useToast();
  const [selectedFilter, setSelectedFilter] = useState<HairStyleFilter>('all');
  const [hairStyles, setHairStyles] = useState<HairStyleItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const loadHairStyles = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchHairStylesApi();
      setHairStyles(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHairStyles();
  }, [loadHairStyles]);

  const filteredHairStyles = useMemo(() => {
    return hairStyles.filter((item) => {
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
  }, [selectedFilter, hairStyles]);

  const gridData = useMemo<Array<HairStyleItem | { id: string; isSpacer: true }>>(
    () =>
      filteredHairStyles.length % 2 === 1
        ? [...filteredHairStyles, { id: '__hairstyle_spacer__', isSpacer: true }]
        : filteredHairStyles,
    [filteredHairStyles],
  );

  const renderHeader = () => (
    <View style={styles.headerWrapper}>
      {/* Top Navigation */}
      <View style={styles.navBar}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={
            onMenuPress ||
            (() => toast.info('Mở thanh điều hướng Salon', 'Menu'))
          }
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
          onPress={
            onNotificationPress ||
            (() =>
              toast.info('Bạn có 1 thông báo mới từ salon!', 'Thông báo'))
          }
          activeOpacity={0.7}
        >
          <AppIcon name="bell" size={18} color="#94A3B8" />
          {hasUnreadNotifications && <View style={styles.notificationBadge} />}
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
          data={gridData}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={renderHeader()}
          ListEmptyComponent={
            loading ? (
              <View style={styles.emptyBox}>
                <ActivityIndicator size="large" color="#38BDF8" />
                <Text style={styles.emptyText}>Đang tải danh sách kiểu tóc...</Text>
              </View>
            ) : (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>
                  Chưa có kiểu tóc nào phù hợp.
                </Text>
                <TouchableOpacity
                  style={styles.retryBtn}
                  onPress={loadHairStyles}
                  activeOpacity={0.8}
                >
                  <Text style={styles.retryBtnText}>Tải lại</Text>
                </TouchableOpacity>
              </View>
            )
          }
          renderItem={({ item }) =>
            'isSpacer' in item ? (
              <View style={styles.cardSpacer} />
            ) : (
              <HairStyleCard
                item={item}
                onPressDetail={onSelectHairStyle}
                onPressTryAI={onTryAI}
              />
            )
          }
        />

        {/* Floating Action Button */}
        <FloatingBookingButton
          onPress={
            onBookPress ||
            (() => toast.info('Đặt lịch hẹn nhanh', 'Đặt lịch hẹn nhanh'))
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
  notificationBadge: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#38BDF8',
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
  cardSpacer: {
    flex: 1,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
    gap: 12,
  },
  emptyText: {
    color: '#8E9CAE',
    fontSize: 13.5,
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: '#1E3A5F',
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  retryBtnText: {
    color: '#60A5FA',
    fontSize: 13,
    fontWeight: '700',
  },
});
