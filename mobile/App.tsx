import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, StatusBar, Platform } from 'react-native';
import axios from 'axios';
import { API_BASE_URL } from './src/services/api';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { HomeScreen } from './src/screens/HomeScreen';
import { ServicesScreen } from './src/screens/ServicesScreen';
import { ServiceDetailScreen } from './src/screens/ServiceDetailScreen';
import { HairStylesScreen } from './src/screens/HairStylesScreen';
import { HairStyleDetailScreen } from './src/screens/HairStyleDetailScreen';
import { BookingScreen, BookingViewMode } from './src/screens/BookingScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { ReviewScreen } from './src/screens/ReviewScreen';
import { StaffsScreen } from './src/screens/StaffsScreen';
import { StaffDetailScreen } from './src/screens/StaffDetailScreen';
import { BottomTabBar, MainTabType } from './src/components/BottomTabBar';
import { SidebarDrawer, SidebarNavTarget } from './src/components/SidebarDrawer';
import { AITryOnModal } from './src/components/AITryOnModal';
import { FloatingAIChatButton } from './src/components/FloatingAIChatButton';
import { AIChatModal } from './src/components/AIChatModal';
import { NotificationModal } from './src/components/NotificationModal';
import { HairStyleItem } from './src/types/hairstyle';
import { ServiceItem } from './src/types/service';
import { StaffItem } from './src/types/staff';
import { AuthUser } from './src/types/auth';
import { AppointmentRecord } from './src/types/booking';
import { ChatSuggestionItem } from './src/types/chat';
import {
  resolveHairStyleFromSuggestion,
  resolveServiceFromSuggestion,
} from './src/services/chatApi';
import { MOCK_HAIRSTYLES } from './src/services/mockHairstyles';
import { MOCK_SERVICES } from './src/services/mockData';
import {
  fetchMyAppointmentsApi,
  markAppointmentNotificationReadApi,
  markAllAppointmentNotificationsReadApi,
} from './src/services/bookingApi';
import { ToastProvider, useToast } from './src/components/Toast';
import { DialogProvider } from './src/components/CustomDialog';
import { StaffAppointmentsScreen } from './src/screens/StaffAppointmentsScreen';
import { StaffDashboardScreen } from './src/screens/StaffDashboardScreen';
import { StaffBottomTabBar, StaffTabType } from './src/components/StaffBottomTabBar';
import { MOCK_FALLBACK_STAFF_USER } from './src/services/authApi';

const DEMO_USER: AuthUser = {
  id: '1',
  fullName: 'Nguyễn Thị Mai',
  email: 'mai.nguyen@gmail.com',
  phoneNumber: '0901 234 567',
  role: 'CUSTOMER',
  membershipLevel: 'Vàng',
  customerId: '1',
};

function MainApp() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  // Đẩy giao diện xuống dưới để tránh bị chèn bởi camera punch-hole và thanh status bar
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 8 : 16,
  );

  const [currentTab, setCurrentTab] = useState<MainTabType>('home');
  const [staffTab, setStaffTab] = useState<StaffTabType>('appointments');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(DEMO_USER);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [isAIChatOpen, setIsAIChatOpen] = useState<boolean>(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState<boolean>(false);
  const [notificationIds, setNotificationIds] = useState<string[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);

  const handleToggleRole = async () => {
    if (currentUser?.role === 'STAFF') {
      setCurrentUser(DEMO_USER);
      setCurrentTab('home');
      toast.info('Đã chuyển sang tài khoản Khách hàng (Nguyễn Thị Mai)', 'Phân quyền tài khoản');
      return;
    }

    try {
      const res = await axios.get(`${API_BASE_URL}/staffs`, { timeout: 4000 });
      const list = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.data)
        ? res.data.data
        : [];
      const firstStaff = list[0];
      if (firstStaff) {
        const realStaffUser: AuthUser = {
          id: String(firstStaff.userId || firstStaff.id),
          staffId: String(firstStaff.id),
          fullName: firstStaff.fullName || `Nhân viên #${firstStaff.id}`,
          email: firstStaff.email || '',
          phoneNumber: firstStaff.phoneNumber || '',
          role: 'STAFF',
          avatarUrl: firstStaff.avatarUrl || undefined,
          roleTitle: firstStaff.bio || firstStaff.roleTitle || 'Stylist tại salon',
          experienceYears: Number(firstStaff.experienceYears || 0),
          ratingAvg: Number(firstStaff.ratingAvg || 4.8),
        };
        setCurrentUser(realStaffUser);
        setStaffTab('appointments');
        toast.success(
          `Đã chuyển sang tài khoản Nhân viên (${realStaffUser.fullName})`,
          'Phân quyền tài khoản',
        );
        return;
      }
    } catch {
      // Fallback if backend unreachable
    }

    setCurrentUser(MOCK_FALLBACK_STAFF_USER);
    setStaffTab('appointments');
    toast.success(
      `Đã chuyển sang tài khoản Nhân viên (${MOCK_FALLBACK_STAFF_USER.fullName})`,
      'Phân quyền tài khoản',
    );
  };
  const syncNotificationIds = useCallback(async () => {
    try {
      const list = await fetchMyAppointmentsApi(currentUser?.customerId || '1');
      const allIds = list.map((a) => `${a.id}_${a.status}`);
      const dbReadIds = list
        .filter((a) => Boolean(a.isNotificationRead))
        .map((a) => `${a.id}_${a.status}`);
      setNotificationIds(allIds);
      setReadNotificationIds(dbReadIds);
    } catch {
      // Ignore sync error
    }
  }, [currentUser?.customerId]);

  useEffect(() => {
    syncNotificationIds();
  }, [syncNotificationIds, currentTab]);

  const hasUnreadNotifications = notificationIds.some(
    (id) => !readNotificationIds.includes(id),
  );
  const [bookingInitialMode, setBookingInitialMode] =
    useState<BookingViewMode>('wizard');

  const [selectedHairStyle, setSelectedHairStyle] =
    useState<HairStyleItem | null>(null);
  const [selectedServiceForDetail, setSelectedServiceForDetail] =
    useState<ServiceItem | null>(null);
  const [aiTryOnTarget, setAiTryOnTarget] = useState<HairStyleItem | null>(
    null,
  );
  const [aiTryOnViewMode, setAiTryOnViewMode] = useState<
    'try_on' | 'saved_results'
  >('try_on');
  const [tryOnRefreshKey, setTryOnRefreshKey] = useState<number>(0);
  const [initialBookingService, setInitialBookingService] =
    useState<ServiceItem | null>(null);
  const [initialBookingServices, setInitialBookingServices] =
    useState<ServiceItem[] | null>(null);
  const [initialBookingHairStyle, setInitialBookingHairStyle] =
    useState<HairStyleItem | null>(null);
  const [isReviewOpen, setIsReviewOpen] = useState<boolean>(false);
  const [reviewTargetAppt, setReviewTargetAppt] =
    useState<AppointmentRecord | null>(null);
  const [isStaffsOpen, setIsStaffsOpen] = useState<boolean>(false);
  const [selectedStaff, setSelectedStaff] = useState<StaffItem | null>(null);

  const handleOpenReview = (appt?: AppointmentRecord | null) => {
    setSelectedHairStyle(null);
    setReviewTargetAppt(appt || null);
    setIsReviewOpen(true);
  };

  const handleSelectHairStyle = (item: HairStyleItem) => {
    setSelectedHairStyle(item);
  };

  const handleBackFromDetail = () => {
    setSelectedHairStyle(null);
  };

  const handleTryAI = (item: HairStyleItem) => {
    setAiTryOnViewMode('try_on');
    setAiTryOnTarget(item);
  };

  const handleStartBookingWithService = (service?: ServiceItem) => {
    if (service) {
      setInitialBookingService(service);
      toast.success(`Đã chọn "${service.name}". Đang tải khung giờ trống...`, 'Đặt lịch hẹn');
    }
    setSelectedHairStyle(null);
    setBookingInitialMode('wizard');
    setCurrentTab('booking');
  };

  const handleBookFromHairStyle = (
    item: HairStyleItem,
    serviceOrList?: ServiceItem[] | ServiceItem | string,
  ) => {
    setInitialBookingHairStyle(item);
    if (Array.isArray(serviceOrList) && serviceOrList.length > 0) {
      setInitialBookingService(null);
      setInitialBookingServices(serviceOrList);
      toast.success(
        `Đã chọn ${serviceOrList.length} dịch vụ đi kèm kiểu "${item.name}".`,
        'Đặt lịch hẹn',
      );
      setSelectedHairStyle(null);
      setBookingInitialMode('wizard');
      setCurrentTab('booking');
      return;
    }
    if (
      serviceOrList &&
      typeof serviceOrList !== 'string' &&
      !Array.isArray(serviceOrList)
    ) {
      setInitialBookingServices(null);
      handleStartBookingWithService(serviceOrList);
      return;
    }
    const resolvedServiceName =
      (typeof serviceOrList === 'string' ? serviceOrList : undefined) ||
      item.relatedServices?.[0] ||
      (item.genderCategory === 'MALE' ? 'Cắt tóc nam' : 'Cắt tóc nữ');
    const bookingItem: ServiceItem = {
      id: 'hs_booking_' + item.id,
      name: resolvedServiceName,
      category: 'cut',
      categoryName: item.genderLabel,
      durationMinutes: 45,
      price: item.priceFrom,
      priceFormatted: item.priceFromFormatted,
      iconType: 'scissors',
      description: item.description,
    };
    setInitialBookingServices(null);
    handleStartBookingWithService(bookingItem);
  };

  const handleOpenBookingFlow = () => {
    setSelectedHairStyle(null);
    setBookingInitialMode('wizard');
    setCurrentTab('booking');
  };

  const handleOpenAppointments = () => {
    setSelectedHairStyle(null);
    setBookingInitialMode('my_appointments');
    setCurrentTab('booking');
  };

  const handleSidebarNavigate = (target: SidebarNavTarget) => {
    setIsSidebarOpen(false);
    setSelectedHairStyle(null);
    setSelectedStaff(null);
    if (target === 'ai_chat') {
      setIsAIChatOpen(true);
    } else if (target === 'staff_appointments') {
      setIsReviewOpen(false);
      setIsStaffsOpen(false);
      setStaffTab('appointments');
    } else if (target === 'staff_dashboard') {
      setIsReviewOpen(false);
      setIsStaffsOpen(false);
      setStaffTab('dashboard');
    } else if (target === 'reviews') {
      setIsStaffsOpen(false);
      handleOpenReview(null);
    } else if (target === 'staffs') {
      setIsReviewOpen(false);
      setIsStaffsOpen(true);
    } else if (target === 'my_appointments') {
      setIsReviewOpen(false);
      setIsStaffsOpen(false);
      handleOpenAppointments();
    } else {
      setIsReviewOpen(false);
      setIsStaffsOpen(false);
      setBookingInitialMode('wizard');
      setCurrentTab(target as MainTabType);
    }
  };

  const handleBookFromChatSuggestion = (suggestion: ChatSuggestionItem) => {
    setIsReviewOpen(false);
    setIsStaffsOpen(false);
    setSelectedStaff(null);
    if (suggestion.type === 'hairstyle') {
      const hs = resolveHairStyleFromSuggestion(suggestion);
      handleBookFromHairStyle(hs);
      return;
    }
    const svc = resolveServiceFromSuggestion(suggestion);
    handleStartBookingWithService(svc);
  };

  const isStaffRole = currentUser?.role === 'STAFF';

  const activeSidebarItem: SidebarNavTarget = isStaffRole
    ? staffTab === 'appointments'
      ? 'staff_appointments'
      : staffTab === 'dashboard'
      ? 'staff_dashboard'
      : 'profile'
    : isReviewOpen
    ? 'reviews'
    : isStaffsOpen
    ? 'staffs'
    : currentTab === 'booking' && bookingInitialMode === 'my_appointments'
    ? 'my_appointments'
    : currentTab;
  return (
    <View style={[styles.container, { paddingTop: topPadding }]}>
      <StatusBar barStyle="light-content" />

      {/* Main Content Area */}
      <View style={styles.screenContainer}>
        {isReviewOpen ? (
          <ReviewScreen
            appointment={reviewTargetAppt}
            user={currentUser}
            onBack={() => setIsReviewOpen(false)}
            onMenuPress={() => setIsSidebarOpen(true)}
            onNotificationPress={() => setIsNotificationOpen(true)}
            hasUnreadNotifications={hasUnreadNotifications}
            onNavigateBooking={() => {
              setIsReviewOpen(false);
              handleOpenBookingFlow();
            }}
          />
        ) : isStaffRole && currentUser ? (
          /* ================= GIAO DIỆN NHÂN VIÊN (STAFF ROLE) ================= */
          staffTab === 'appointments' ? (
            <StaffAppointmentsScreen
              user={currentUser}
              onMenuPress={() => setIsSidebarOpen(true)}
              onNotificationPress={() => setIsNotificationOpen(true)}
              hasUnreadNotifications={hasUnreadNotifications}
              onSwitchToCustomerRole={handleToggleRole}
            />
          ) : staffTab === 'dashboard' ? (
            <StaffDashboardScreen
              user={currentUser}
              onMenuPress={() => setIsSidebarOpen(true)}
              onNotificationPress={() => setIsNotificationOpen(true)}
              hasUnreadNotifications={hasUnreadNotifications}
            />
          ) : (
            <ProfileScreen
              user={currentUser}
              refreshTryOnKey={tryOnRefreshKey}
              onProfileUpdated={(updated) => setCurrentUser(updated)}
              onLogout={() => {
                setCurrentUser(null);
                setAuthMode('login');
              }}
              onBookingPress={handleOpenBookingFlow}
              onMenuPress={() => setIsSidebarOpen(true)}
              onNotificationPress={() => setIsNotificationOpen(true)}
              hasUnreadNotifications={hasUnreadNotifications}
              onBookWithHairStyle={handleBookFromHairStyle}
              onOpenSavedTryOns={() => {
                setAiTryOnViewMode('saved_results');
                setAiTryOnTarget(MOCK_HAIRSTYLES[0]);
              }}
            />
          )
        ) : isStaffsOpen ? (
          selectedStaff ? (
            <StaffDetailScreen
              staffItem={selectedStaff}
              onBack={() => setSelectedStaff(null)}
              onBookStaff={(staff) => {
                setSelectedStaff(null);
                setIsStaffsOpen(false);
                toast.info(
                  `Chuyển sang đặt lịch với stylist ${staff.fullName}`,
                  'Đặt lịch hẹn',
                );
                handleOpenBookingFlow();
              }}
              onSelectHairStyle={(hs) => {
                setSelectedStaff(null);
                setIsStaffsOpen(false);
                setCurrentTab('hairstyles');
                setSelectedHairStyle(hs);
              }}
              onNotificationPress={() => setIsNotificationOpen(true)}
              hasUnreadNotifications={hasUnreadNotifications}
            />
          ) : (
            <StaffsScreen
              onSelectStaff={(staff) => setSelectedStaff(staff)}
              onOpenBooking={() => {
                setIsStaffsOpen(false);
                handleOpenBookingFlow();
              }}
              onMenuPress={() => setIsSidebarOpen(true)}
              onNotificationPress={() => setIsNotificationOpen(true)}
              hasUnreadNotifications={hasUnreadNotifications}
            />
          )
        ) : currentTab === 'home' ? (
          <HomeScreen
            onMenuPress={() => setIsSidebarOpen(true)}
            onNotificationPress={() => setIsNotificationOpen(true)}
            hasUnreadNotifications={hasUnreadNotifications}
            onOpenAppointments={handleOpenAppointments}
            onOpenBooking={handleOpenBookingFlow}
            onOpenAIModal={() => {
              setAiTryOnViewMode('try_on');
              setAiTryOnTarget(MOCK_HAIRSTYLES[0]);
            }}
            onSeeAllServices={() => setCurrentTab('services')}
            onSeeAllHairstyles={() => setCurrentTab('hairstyles')}
            onSelectService={handleStartBookingWithService}
            onSelectHairstyle={handleSelectHairStyle}
          />
        ) : currentTab === 'services' ? (
          selectedServiceForDetail ? (
            <ServiceDetailScreen
              service={selectedServiceForDetail}
              onBack={() => setSelectedServiceForDetail(null)}
              onBookPress={handleStartBookingWithService}
              onNotificationPress={() => setIsNotificationOpen(true)}
              hasUnreadNotifications={hasUnreadNotifications}
            />
          ) : (
            <ServicesScreen
              onStartBooking={handleStartBookingWithService}
              onMenuPress={() => setIsSidebarOpen(true)}
              onNotificationPress={() => setIsNotificationOpen(true)}
              hasUnreadNotifications={hasUnreadNotifications}
            />
          )
        ) : currentTab === 'hairstyles' ? (
          selectedHairStyle ? (
            <HairStyleDetailScreen
              hairStyle={selectedHairStyle}
              onBack={handleBackFromDetail}
              onBookPress={handleBookFromHairStyle}
              onTryAIPress={handleTryAI}
              onNotificationPress={() => setIsNotificationOpen(true)}
              hasUnreadNotifications={hasUnreadNotifications}
            />
          ) : (
            <HairStylesScreen
              onSelectHairStyle={handleSelectHairStyle}
              onTryAI={handleTryAI}
              onBookPress={handleOpenBookingFlow}
              onMenuPress={() => setIsSidebarOpen(true)}
              onNotificationPress={() => setIsNotificationOpen(true)}
              hasUnreadNotifications={hasUnreadNotifications}
            />
          )
        ) : currentTab === 'booking' ? (
          <BookingScreen
            user={currentUser}
            initialService={initialBookingService}
            initialServices={initialBookingServices}
            initialHairStyle={initialBookingHairStyle}
            initialViewMode={bookingInitialMode}
            onMenuPress={() => setIsSidebarOpen(true)}
            onClearInitialService={() => setInitialBookingService(null)}
            onClearInitialServices={() => setInitialBookingServices(null)}
            onClearInitialHairStyle={() => setInitialBookingHairStyle(null)}
            onNavigateHome={() => setCurrentTab('home')}
            onOpenReview={handleOpenReview}
          />
        ) : currentUser ? (
          /* Tab: Profile (Logged in Customer) */
          <ProfileScreen
            user={currentUser}
            refreshTryOnKey={tryOnRefreshKey}
            onProfileUpdated={(updated) => setCurrentUser(updated)}
            onLogout={() => {
              setCurrentUser(null);
              setAuthMode('login');
            }}
            onBookingPress={handleOpenBookingFlow}
            onMenuPress={() => setIsSidebarOpen(true)}
            onNotificationPress={() => setIsNotificationOpen(true)}
            hasUnreadNotifications={hasUnreadNotifications}
            onBookWithHairStyle={handleBookFromHairStyle}
            onOpenSavedTryOns={() => {
              setAiTryOnViewMode('saved_results');
              setAiTryOnTarget(MOCK_HAIRSTYLES[0]);
            }}
          />
        ) : authMode === 'register' ? (
          /* Tab: Register */
          <RegisterScreen
            onSuccess={(user) => {
              setCurrentUser(user);
            }}
            onNavigateToLogin={() => setAuthMode('login')}
            onBookingPress={handleOpenBookingFlow}
            onMenuPress={() => setIsSidebarOpen(true)}
            onNotificationPress={() => setIsNotificationOpen(true)}
          />
        ) : (
          /* Tab: Login */
          <LoginScreen
            onSuccess={(user) => {
              setCurrentUser(user);
            }}
            onNavigateToRegister={() => setAuthMode('register')}
            onBookingPress={handleOpenBookingFlow}
            onMenuPress={() => setIsSidebarOpen(true)}
            onNotificationPress={() => setIsNotificationOpen(true)}
          />
        )}
        {/* Floating AI Chat Button (nổi góc dưới phải, phía trên nút Đặt lịch) */}
        {!isStaffRole && (
          <FloatingAIChatButton
            onPress={() => setIsAIChatOpen(true)}
            bottomOffset={82}
          />
        )}
      </View>

      {/* Bottom Tab Bar (shown when not viewing hairstyle/service/staff detail or review screen) */}
      {!selectedHairStyle &&
        !selectedServiceForDetail &&
        !isReviewOpen &&
        !selectedStaff && (
        isStaffRole ? (
          <StaffBottomTabBar
            currentTab={staffTab}
            onTabChange={setStaffTab}
          />
        ) : (
          <BottomTabBar
            currentTab={currentTab}
            onTabChange={(tab) => {
              setIsReviewOpen(false);
              setIsStaffsOpen(false);
              setSelectedStaff(null);
              setCurrentTab(tab);
              setSelectedHairStyle(null);
              setSelectedServiceForDetail(null);
              if (tab === 'booking') {
                setBookingInitialMode('wizard');
              }
            }}
          />
        )
      )}

      {/* Sidebar Drawer Navigation */}
      <SidebarDrawer
        visible={isSidebarOpen}
        activeItem={activeSidebarItem}
        user={currentUser}
        onClose={() => setIsSidebarOpen(false)}
        onNavigate={handleSidebarNavigate}
        onSwitchRole={handleToggleRole}
        onLogout={() => {
          setCurrentUser(null);
          setAuthMode('login');
          setIsSidebarOpen(false);
          toast.info('Bạn đã đăng xuất khỏi tài khoản thành công', 'Đăng xuất');
        }}
      />

      {/* AI Try-On Modal */}
      <AITryOnModal
        visible={aiTryOnTarget !== null}
        hairStyle={aiTryOnTarget}
        initialViewMode={aiTryOnViewMode}
        onClose={() => {
          setAiTryOnTarget(null);
          setTryOnRefreshKey((prev) => prev + 1);
        }}
        onResultSaved={() => setTryOnRefreshKey((prev) => prev + 1)}
        onBookNow={(hs, svcName) => {
          setAiTryOnTarget(null);
          handleBookFromHairStyle(hs, svcName);
        }}
      />

      {/* Notification Modal: Danh sách thông báo cập nhật trạng thái lịch hẹn */}
      <NotificationModal
        visible={isNotificationOpen}
        user={currentUser}
        readIds={readNotificationIds}
        onNotificationsLoaded={(ids, dbReadIds) => {
          setNotificationIds((prev) =>
            prev.length === ids.length && prev.every((v, i) => v === ids[i])
              ? prev
              : ids,
          );
          setReadNotificationIds((prev) =>
            prev.length === dbReadIds.length &&
            prev.every((v, i) => v === dbReadIds[i])
              ? prev
              : dbReadIds,
          );
        }}
        onMarkRead={(id, appointmentId) => {
          setReadNotificationIds((prev) =>
            prev.includes(id) ? prev : [...prev, id],
          );
          markAppointmentNotificationReadApi(appointmentId);
        }}
        onMarkAllRead={(ids) => {
          setReadNotificationIds((prev) => Array.from(new Set([...prev, ...ids])));
          markAllAppointmentNotificationsReadApi(currentUser?.customerId || '1');
        }}
        onClose={() => setIsNotificationOpen(false)}
        onOpenAppointments={() => {
          setIsReviewOpen(false);
          handleOpenAppointments();
        }}
        onOpenReview={(appt) => {
          handleOpenReview(appt);
        }}
      />

      {/* AI Chat Box Modal (Nổi, có lịch sử, trạng thái đang trả lời & thẻ gợi ý) */}
      <AIChatModal
        visible={isAIChatOpen}
        user={currentUser}
        onClose={() => setIsAIChatOpen(false)}
        onSelectHairStyle={(hs) => {
          setIsReviewOpen(false);
          setIsStaffsOpen(false);
          setSelectedStaff(null);
          setSelectedServiceForDetail(null);
          setCurrentTab('hairstyles');
          setSelectedHairStyle(hs);
        }}
        onSelectService={(svc) => {
          setIsReviewOpen(false);
          setIsStaffsOpen(false);
          setSelectedStaff(null);
          setSelectedHairStyle(null);
          setCurrentTab('services');
          setSelectedServiceForDetail(svc);
        }}
        onBookSuggestion={handleBookFromChatSuggestion}
      />
    </View>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <DialogProvider>
          <MainApp />
        </DialogProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050B17',
  },
  screenContainer: {
    flex: 1,
  },
});

export default App;
