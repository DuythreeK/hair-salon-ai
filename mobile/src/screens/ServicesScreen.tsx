import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Header } from '../components/Header';
import { SearchBar } from '../components/SearchBar';
import { CategoryFilter } from '../components/CategoryFilter';
import { ServiceCard } from '../components/ServiceCard';
import { Pagination } from '../components/Pagination';
import { FloatingBookingButton } from '../components/FloatingBookingButton';
import { BookingModal } from '../components/BookingModal';
import { AppIcon } from '../components/AppIcon';
import { ServiceDetailScreen } from './ServiceDetailScreen';
import { CATEGORIES } from '../services/mockData';
import { fetchServices } from '../services/api';
import { ServiceCategory, ServiceItem } from '../types/service';
import { useToast } from '../components/Toast';

const ITEMS_PER_PAGE = 8;

interface ServicesScreenProps {
  onStartBooking?: (service?: ServiceItem) => void;
  onMenuPress?: () => void;
  onNotificationPress?: () => void;
  hasUnreadNotifications?: boolean;
}

export const ServicesScreen: React.FC<ServicesScreenProps> = ({
  onStartBooking,
  onMenuPress,
  onNotificationPress,
  hasUnreadNotifications = false,
}) => {
  const toast = useToast();
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] =
    useState<ServiceCategory>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isBackendConnected, setIsBackendConnected] = useState<boolean>(false);

  const [selectedService, setSelectedService] = useState<ServiceItem | null>(
    null,
  );
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [isDetailVisible, setIsDetailVisible] = useState<boolean>(false);

  // Load services from API / Database
  const loadServices = useCallback(
    async (
      page: number,
      category: ServiceCategory,
      search: string,
      isRefresh: boolean = false,
    ) => {
      if (isRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      try {
        const result = await fetchServices({
          page,
          limit: ITEMS_PER_PAGE,
          category,
          search,
        });

        setServices(result.data);
        setTotalItems(result.total);
        setTotalPages(result.totalPages);
        setIsBackendConnected(result.isFromBackend);
      } catch (error) {
        console.error('Error loading services:', error);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    loadServices(currentPage, selectedCategory, searchQuery);
  }, [loadServices, currentPage, selectedCategory, searchQuery]);

  // Handlers
  const handleCategoryChange = (category: ServiceCategory) => {
    setSelectedCategory(category);
    setCurrentPage(1);
  };

  const handleSearchChange = (text: string) => {
    setSearchQuery(text);
    setCurrentPage(1);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setCurrentPage(1);
  };

  const handleRefresh = () => {
    loadServices(currentPage, selectedCategory, searchQuery, true);
  };

  const handleOpenDetail = (service: ServiceItem) => {
    setSelectedService(service);
    setIsDetailVisible(true);
  };

  const handleBookPress = (service: ServiceItem) => {
    if (onStartBooking) {
      setIsDetailVisible(false);
      onStartBooking(service);
      return;
    }
    setSelectedService(service);
    setModalVisible(true);
  };

  const handleConfirmBooking = (service: ServiceItem) => {
    setModalVisible(false);
    if (onStartBooking) {
      onStartBooking(service);
      return;
    }
    toast.success(
      `Bạn đã chọn dịch vụ "${service.name}". Chuyển sang bước chọn Stylist và ngày giờ!`,
      'Đặt lịch thành công',
    );
  };

  const handleFabPress = () => {
    if (onStartBooking) {
      onStartBooking(services[0]);
      return;
    }
    if (services.length > 0) {
      handleOpenDetail(services[0]);
    }
  };

  const renderHeader = () => (
    <View>
      <Header
        notificationCount={hasUnreadNotifications ? 1 : 0}
        onMenuPress={
          onMenuPress ||
          (() => toast.info('Mở thanh điều hướng Salon Hair AI', 'Menu'))
        }
        onNotificationPress={
          onNotificationPress ||
          (() =>
            toast.info('Bạn có 1 thông báo ưu đãi mới từ salon!', 'Thông báo'))
        }
      />

      {/* Backend connection indicator badge
      <View style={styles.badgeRow}>
        <View
          style={[
            styles.statusDot,
            { backgroundColor: isBackendConnected ? '#10B981' : '#38BDF8' },
          ]}
        />
        <Text style={styles.statusText}>
          {isBackendConnected
            ? 'Đang kết nối: Backend MySQL Database'
            : 'Đang kết nối: Dữ liệu Salon trực tuyến'}
        </Text>
      </View> */}

      {/* Search Bar - Tiêu chí: tìm kiếm theo tên */}
      <SearchBar
        query={searchQuery}
        onChangeQuery={handleSearchChange}
        onClear={handleClearSearch}
      />

      {/* Category Filter - Tiêu chí: lọc theo danh mục */}
      <CategoryFilter
        categories={CATEGORIES}
        selectedCategory={selectedCategory}
        onSelectCategory={handleCategoryChange}
      />
    </View>
  );

  const renderFooter = () => {
    if (isLoading && services.length === 0) {
      return null;
    }
    return (
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        totalItems={totalItems}
        startIndex={(currentPage - 1) * ITEMS_PER_PAGE}
        endIndex={currentPage * ITEMS_PER_PAGE}
        onPageChange={(page) => setCurrentPage(page)}
      />
    );
  };

  const renderEmptyState = () => {
    if (isLoading) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Đang tải danh sách dịch vụ...</Text>
        </View>
      );
    }

    return (
      <View style={styles.emptyContainer}>
        <View style={{ marginBottom: 12 }}>
          <AppIcon name="search" size={34} color="#64748B" />
        </View>
        <Text style={styles.emptyTitle}>Không tìm thấy dịch vụ nào</Text>
        <Text style={styles.emptySubtitle}>
          Thử tìm kiếm với từ khóa khác hoặc bỏ chọn bộ lọc để xem toàn bộ dịch vụ.
        </Text>
        <TouchableOpacity
          style={styles.resetFilterBtn}
          onPress={handleResetFilters}
          activeOpacity={0.8}
        >
          <Text style={styles.resetFilterText}>Đặt lại bộ lọc</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const gridData: Array<ServiceItem | { id: string; isSpacer: true }> =
    services.length % 2 === 1
      ? [...services, { id: '__service-grid-spacer__', isSpacer: true }]
      : services;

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
          ListFooterComponent={renderFooter() ?? undefined}
          ListEmptyComponent={renderEmptyState()}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor="#3B82F6"
              colors={['#3B82F6']}
            />
          }
          renderItem={({ item }) =>
            'isSpacer' in item ? (
              <View style={styles.cardSpacer} />
            ) : (
              <ServiceCard
                item={item}
                onBookPress={handleBookPress}
                onCardPress={handleOpenDetail}
              />
            )
          }
        />

        {/* Floating Action Button */}
        <FloatingBookingButton onPress={handleFabPress} />

        {/* Booking Details Modal */}
        <BookingModal
          visible={modalVisible}
          service={selectedService}
          onClose={() => setModalVisible(false)}
          onConfirm={handleConfirmBooking}
        />

        {/* Service Detail Overlay (giữ nguyên FlatList bên dưới để không bị reset vị trí cuộn) */}
        {isDetailVisible && selectedService && (
          <View style={[StyleSheet.absoluteFill, { zIndex: 20 }]}>
            <ServiceDetailScreen
              service={selectedService}
              onBack={() => setIsDetailVisible(false)}
              onBookPress={handleBookPress}
              onNotificationPress={onNotificationPress}
              hasUnreadNotifications={hasUnreadNotifications}
            />
          </View>
        )}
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
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    marginBottom: 8,
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  listContent: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  columnWrapper: {
    paddingHorizontal: 16,
    gap: 12,
    justifyContent: 'space-between',
  },
  cardSpacer: {
    flex: 1,
  },
  loadingContainer: {
    paddingVertical: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#8E9CAE',
    marginTop: 12,
    fontSize: 13,
  },
  emptyContainer: {
    paddingHorizontal: 32,
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
    opacity: 0.8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13.5,
    color: '#8E9CAE',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
  },
  resetFilterBtn: {
    backgroundColor: '#1E2F4C',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2D446E',
  },
  resetFilterText: {
    color: '#60A5FA',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
