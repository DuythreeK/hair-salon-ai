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
import {
  BookingScreen,
  BookingViewMode,
  AppointmentFilterTab,
} from './src/screens/BookingScreen';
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
import { AITryOnResultRecord, HairStyleItem } from './src/types/hairstyle';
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
import {
  MOCK_FALLBACK_STAFF_USER,
  setAuthToken,
  setCachedUser,
} from './src/services/authApi';
import { fetchAdminCustomerDetailApi } from './src/services/adminApi';
import {
  AdminBottomTabBar,
  AdminTabType,
} from './src/screens/admin/AdminBottomTabBar';
import { AdminDashboardScreen } from './src/screens/admin/AdminDashboardScreen';
import { AdminAppointmentsScreen } from './src/screens/admin/AdminAppointmentsScreen';
import { AdminWorkSchedulesScreen } from './src/screens/admin/AdminWorkSchedulesScreen';
import { AdminInvoicesScreen } from './src/screens/admin/AdminInvoicesScreen';
import { AdminCustomersScreen } from './src/screens/admin/AdminCustomersScreen';
import { AdminStaffsScreen } from './src/screens/admin/AdminStaffsScreen';
import { AdminHairStylesScreen } from './src/screens/admin/AdminHairStylesScreen';
import { AdminServicesScreen } from './src/screens/admin/AdminServicesScreen';
import { AdminStaffSkillsScreen } from './src/screens/admin/AdminStaffSkillsScreen';
import { AdminReviewsScreen } from './src/screens/admin/AdminReviewsScreen';

const ADMIN_DEMO_USER: AuthUser = {
  id: '1',
  fullName: 'System Admin',
  email: 'admin@salon.com',
  phoneNumber: '0900000001',
  role: 'ADMIN',
};

const DEFAULT_DB_CUSTOMER: AuthUser = {
  id: '4',
  fullName: 'Le Van C',
  email: 'customer1@salon.com',
  phoneNumber: '0900000004',
  role: 'CUSTOMER',
  membershipLevel: 'VIP',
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
  const [adminTab, setAdminTab] = useState<AdminTabType>('dashboard');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(
    DEFAULT_DB_CUSTOMER,
  );

  const loadFirstActiveCustomer = useCallback(async (): Promise<AuthUser> => {
    try {
      const leVanC = await fetchAdminCustomerDetailApi('1');
      if (leVanC) {
        return {
          id: String(leVanC.userId),
          customerId: String(leVanC.id),
          fullName: leVanC.fullName,
          email: leVanC.email,
          phoneNumber: leVanC.phoneNumber,
          avatarUrl: leVanC.avatarUrl || undefined,
          membershipLevel: leVanC.membershipLevel || 'VIP',
          role: 'CUSTOMER',
        };
      }
    } catch {
      // Fallback to real DB customer #1 (Le Van C) if backend is temporarily unreachable
    }
    return DEFAULT_DB_CUSTOMER;
  }, []);

  useEffect(() => {
    let mounted = true;
    loadFirstActiveCustomer().then((realCustomer) => {
      if (mounted) {
        setCurrentUser((prev) =>
          prev && prev.role === 'CUSTOMER' ? realCustomer : prev,
        );
      }
    });
    return () => {
      mounted = false;
    };
  }, [loadFirstActiveCustomer]);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [isAIChatOpen, setIsAIChatOpen] = useState<boolean>(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState<boolean>(false);
  const [notificationIds, setNotificationIds] = useState<string[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);

  const handleToggleRole = async () => {
    if (currentUser?.role === 'STAFF' || currentUser?.role === 'ADMIN') {
      const realCustomer = await loadFirstActiveCustomer();
      setCurrentUser(realCustomer);
      setCurrentTab('home');
      toast.info(
        `Đã chuyển sang tài khoản Khách hàng (${realCustomer.fullName})`,
        'Phân quyền tài khoản',
      );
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

  const handleSwitchToAdminRole = () => {
    setIsReviewOpen(false);
    setIsStaffsOpen(false);
    setSelectedHairStyle(null);
    setSelectedStaff(null);
    setCurrentUser(ADMIN_DEMO_USER);
    setAdminTab('dashboard');
    toast.success('Đã chuyển sang giao diện Quản trị viên (Admin)', 'Phân quyền tài khoản');
  };
  const syncNotificationIds = useCallback(async () => {
    if (!currentUser) {
      setNotificationIds([]);
      setReadNotificationIds([]);
      return;
    }
    try {
      const list = await fetchMyAppointmentsApi(currentUser.customerId || '1');
      const allIds = list.map((a) => `${a.id}_${a.status}`);
      const dbReadIds = list
        .filter((a) => Boolean(a.isNotificationRead))
        .map((a) => `${a.id}_${a.status}`);
      setNotificationIds(allIds);
      setReadNotificationIds(dbReadIds);
    } catch {
      // Ignore sync error
    }
  }, [currentUser]);

  useEffect(() => {
    syncNotificationIds();
  }, [syncNotificationIds, currentTab]);

  const hasUnreadNotifications = notificationIds.some(
    (id) => !readNotificationIds.includes(id),
  );
  const [bookingInitialMode, setBookingInitialMode] =
    useState<BookingViewMode>('wizard');
  const [bookingInitialFilter, setBookingInitialFilter] =
    useState<AppointmentFilterTab>('upcoming');

  const [selectedHairStyle, setSelectedHairStyle] =
    useState<HairStyleItem | null>(null);
  const [selectedServiceDetail, setSelectedServiceDetail] =
    useState<ServiceItem | null>(null);
  const [aiTryOnTarget, setAiTryOnTarget] = useState<HairStyleItem | null>(
    null,
  );
  const [consultationAIResult, setConsultationAIResult] = useState<{
    hairStyle: HairStyleItem;
    customOptions: Record<string, string>;
    result: AITryOnResultRecord | null;
    nonce: number;
  } | null>(null);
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

  const requireAuth = useCallback(
    (featureName: string): boolean => {
      if (currentUser) return true;
      setIsSidebarOpen(false);
      setIsAIChatOpen(false);
      setIsNotificationOpen(false);
      setAiTryOnTarget(null);
      setSelectedHairStyle(null);
      setSelectedServiceDetail(null);
      setSelectedStaff(null);
      setIsReviewOpen(false);
      setIsStaffsOpen(false);
      setAuthMode('login');
      setCurrentTab('profile');
      toast.warning(
        `Vui lòng đăng nhập để sử dụng tính năng ${featureName}.`,
        'Yêu cầu đăng nhập',
      );
      return false;
    },
    [currentUser, toast],
  );

  const handleLogout = useCallback(() => {
    setAuthToken(null);
    setCachedUser(null);
    setCurrentUser(null);
    setIsSidebarOpen(false);
    setIsAIChatOpen(false);
    setIsNotificationOpen(false);
    setAiTryOnTarget(null);
    setConsultationAIResult(null);
    setSelectedHairStyle(null);
    setSelectedServiceDetail(null);
    setSelectedStaff(null);
    setIsReviewOpen(false);
    setIsStaffsOpen(false);
    setNotificationIds([]);
    setReadNotificationIds([]);
    setAuthMode('login');
    setCurrentTab('profile');
    toast.info('Bạn đã đăng xuất khỏi tài khoản thành công', 'Đăng xuất');
  }, [toast]);

  const handleOpenNotifications = useCallback(() => {
    if (!requireAuth('xem thông báo')) return;
    setIsNotificationOpen(true);
  }, [requireAuth]);

  const handleOpenReview = (appt?: AppointmentRecord | null) => {
    if (!requireAuth('đánh giá dịch vụ')) return;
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
    if (!requireAuth('đặt lịch hẹn')) return;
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
    if (!requireAuth('đặt lịch hẹn')) return;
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
    if (!requireAuth('đặt lịch hẹn')) return;
    setSelectedHairStyle(null);
    setBookingInitialMode('wizard');
    setCurrentTab('booking');
  };

  const handleOpenAppointments = () => {
    if (!requireAuth('xem lịch hẹn của tôi')) return;
    setSelectedHairStyle(null);
    setBookingInitialMode('my_appointments');
    setBookingInitialFilter('upcoming');
    setCurrentTab('booking');
  };

  const handleSidebarNavigate = (target: SidebarNavTarget) => {
    setIsSidebarOpen(false);
    setSelectedHairStyle(null);
    setSelectedServiceDetail(null);
    setSelectedStaff(null);
    if (target === 'ai_chat') {
      setIsAIChatOpen(true);
    } else if (target === 'admin_dashboard') {
      if (!requireAuth('quản trị salon')) return;
      setAdminTab('dashboard');
    } else if (target === 'admin_appointments') {
      if (!requireAuth('quản lý lịch hẹn')) return;
      setAdminTab('appointments');
    } else if (target === 'admin_schedules') {
      if (!requireAuth('quản lý lịch làm việc')) return;
      setAdminTab('schedules');
    } else if (target === 'admin_invoices') {
      if (!requireAuth('quản lý hóa đơn')) return;
      setAdminTab('invoices');
    } else if (target === 'admin_customers') {
      if (!requireAuth('quản lý khách hàng')) return;
      setAdminTab('customers');
    } else if (target === 'admin_staffs') {
      if (!requireAuth('quản lý nhân viên')) return;
      setAdminTab('staffs');
    } else if (target === 'admin_hairstyles') {
      if (!requireAuth('quản lý kiểu tóc')) return;
      setAdminTab('hairstyles');
    } else if (target === 'admin_services') {
      if (!requireAuth('quản lý dịch vụ & bảng giá')) return;
      setAdminTab('services');
    } else if (target === 'admin_skills') {
      if (!requireAuth('quản lý kỹ năng nhân viên')) return;
      setAdminTab('skills');
    } else if (target === 'admin_reviews') {
      if (!requireAuth('quản lý đánh giá')) return;
      setAdminTab('reviews');
    } else if (target === 'staff_appointments') {
      if (!requireAuth('lịch hẹn nhân viên')) return;
      setIsReviewOpen(false);
      setIsStaffsOpen(false);
      setStaffTab('appointments');
    } else if (target === 'staff_dashboard') {
      if (!requireAuth('hiệu suất nhân viên')) return;
      setIsReviewOpen(false);
      setIsStaffsOpen(false);
      setStaffTab('dashboard');
    } else if (target === 'reviews') {
      if (!requireAuth('đánh giá dịch vụ')) return;
      setIsStaffsOpen(false);
      handleOpenReview(null);
    } else if (target === 'staffs') {
      if (!requireAuth('xem đội ngũ nhân viên')) return;
      setIsReviewOpen(false);
      setIsStaffsOpen(true);
    } else if (target === 'my_appointments') {
      if (!requireAuth('xem lịch hẹn của tôi')) return;
      setIsReviewOpen(false);
      setIsStaffsOpen(false);
      handleOpenAppointments();
    } else if (target === 'booking') {
      if (!requireAuth('đặt lịch cắt tóc')) return;
      setIsReviewOpen(false);
      setIsStaffsOpen(false);
      setBookingInitialMode('wizard');
      setCurrentTab('booking');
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
  const isAdminRole = currentUser?.role === 'ADMIN';

  const activeSidebarItem: SidebarNavTarget = isAdminRole
    ? (`admin_${adminTab}` as SidebarNavTarget)
    : isStaffRole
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
        {isAdminRole && currentUser ? (
          /* ================= GIAO DIỆN QUẢN TRỊ VIÊN (ADMIN ROLE) ================= */
          adminTab === 'dashboard' ? (
            <AdminDashboardScreen
              onMenuPress={() => setIsSidebarOpen(true)}
            />
          ) : adminTab === 'appointments' ? (
            <AdminAppointmentsScreen
              onMenuPress={() => setIsSidebarOpen(true)}
              onNavigateToInvoices={() => setAdminTab('invoices')}
              onOpenAITryOn={(hs) => {
                setAiTryOnViewMode('try_on');
                setAiTryOnTarget(hs || MOCK_HAIRSTYLES[0]);
              }}
              pendingAIResult={consultationAIResult}
              onConsumeAIResult={() => setConsultationAIResult(null)}
            />
          ) : adminTab === 'schedules' ? (
            <AdminWorkSchedulesScreen
              onMenuPress={() => setIsSidebarOpen(true)}
            />
          ) : adminTab === 'invoices' ? (
            <AdminInvoicesScreen
              onMenuPress={() => setIsSidebarOpen(true)}
            />
          ) : adminTab === 'customers' ? (
            <AdminCustomersScreen
              onMenuPress={() => setIsSidebarOpen(true)}
            />
          ) : adminTab === 'staffs' ? (
            <AdminStaffsScreen
              onMenuPress={() => setIsSidebarOpen(true)}
            />
          ) : adminTab === 'hairstyles' ? (
            <AdminHairStylesScreen
              onMenuPress={() => setIsSidebarOpen(true)}
            />
          ) : adminTab === 'services' ? (
            <AdminServicesScreen
              onMenuPress={() => setIsSidebarOpen(true)}
            />
          ) : adminTab === 'skills' ? (
            <AdminStaffSkillsScreen
              onMenuPress={() => setIsSidebarOpen(true)}
            />
          ) : (
            <AdminReviewsScreen
              onMenuPress={() => setIsSidebarOpen(true)}
            />
          )
        ) : isReviewOpen ? (
          <ReviewScreen
            appointment={reviewTargetAppt}
            user={currentUser}
            onBack={() => {
              setIsReviewOpen(false);
              setBookingInitialMode('my_appointments');
              setBookingInitialFilter('completed');
              setCurrentTab('booking');
            }}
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
              onOpenAITryOn={(hs) => {
                setAiTryOnViewMode('try_on');
                setAiTryOnTarget(hs || MOCK_HAIRSTYLES[0]);
              }}
              pendingAIResult={consultationAIResult}
              onConsumeAIResult={() => setConsultationAIResult(null)}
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
            onNotificationPress={handleOpenNotifications}
            hasUnreadNotifications={hasUnreadNotifications}
            onOpenAppointments={handleOpenAppointments}
            onOpenBooking={handleOpenBookingFlow}
            onOpenAIModal={() => {
              setAiTryOnViewMode('try_on');
              setAiTryOnTarget(MOCK_HAIRSTYLES[0]);
            }}
            onSeeAllServices={() => setCurrentTab('services')}
            onSeeAllHairstyles={() => setCurrentTab('hairstyles')}
            onSelectService={(svc) => setSelectedServiceDetail(svc)}
            onSelectHairstyle={handleSelectHairStyle}
          />
        ) : currentTab === 'services' ? (
          <ServicesScreen
            onStartBooking={handleStartBookingWithService}
            onMenuPress={() => setIsSidebarOpen(true)}
            onNotificationPress={handleOpenNotifications}
            hasUnreadNotifications={hasUnreadNotifications}
          />
        ) : currentTab === 'hairstyles' ? (
          <HairStylesScreen
            onSelectHairStyle={handleSelectHairStyle}
            onTryAI={handleTryAI}
            onBookPress={handleOpenBookingFlow}
            onMenuPress={() => setIsSidebarOpen(true)}
            onNotificationPress={handleOpenNotifications}
            hasUnreadNotifications={hasUnreadNotifications}
          />
        ) : currentTab === 'booking' && currentUser ? (
          <BookingScreen
            user={currentUser}
            initialService={initialBookingService}
            initialServices={initialBookingServices}
            initialHairStyle={initialBookingHairStyle}
            initialViewMode={bookingInitialMode}
            initialApptFilter={bookingInitialFilter}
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
            onLogout={handleLogout}
            onBookingPress={handleOpenBookingFlow}
            onMenuPress={() => setIsSidebarOpen(true)}
            onNotificationPress={handleOpenNotifications}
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
              setCachedUser(user);
              setCurrentUser(user);
              setCurrentTab('home');
            }}
            onNavigateToLogin={() => setAuthMode('login')}
            onBookingPress={handleOpenBookingFlow}
            onMenuPress={() => setIsSidebarOpen(true)}
            onNotificationPress={handleOpenNotifications}
          />
        ) : (
          /* Tab: Login */
          <LoginScreen
            onSuccess={(user) => {
              setCachedUser(user);
              setCurrentUser(user);
              if (user.role === 'ADMIN') {
                setAdminTab('dashboard');
              } else if (user.role === 'STAFF') {
                setStaffTab('appointments');
              } else {
                setCurrentTab('home');
              }
            }}
            onNavigateToRegister={() => setAuthMode('register')}
            onBookingPress={handleOpenBookingFlow}
            onMenuPress={() => setIsSidebarOpen(true)}
            onNotificationPress={handleOpenNotifications}
          />
        )}
        {/* Floating AI Chat Button (nổi góc dưới phải, phía trên nút Đặt lịch) */}
        {!isStaffRole && !isAdminRole && !selectedHairStyle && !selectedServiceDetail && (
          <FloatingAIChatButton
            onPress={() => setIsAIChatOpen(true)}
            bottomOffset={82}
          />
        )}

        {/* Detail Overlays: giữ nguyên HomeScreen / HairStylesScreen bên dưới để không bị cuộn về đầu */}
        {selectedHairStyle && (
          <View style={[StyleSheet.absoluteFill, { zIndex: 25 }]}>
            <HairStyleDetailScreen
              hairStyle={selectedHairStyle}
              onBack={handleBackFromDetail}
              onBookPress={handleBookFromHairStyle}
              onTryAIPress={handleTryAI}
              onNotificationPress={handleOpenNotifications}
              hasUnreadNotifications={hasUnreadNotifications}
            />
          </View>
        )}

        {selectedServiceDetail && (
          <View style={[StyleSheet.absoluteFill, { zIndex: 25 }]}>
            <ServiceDetailScreen
              service={selectedServiceDetail}
              onBack={() => setSelectedServiceDetail(null)}
              onBookPress={(svc) => {
                setSelectedServiceDetail(null);
                handleStartBookingWithService(svc);
              }}
              onNotificationPress={handleOpenNotifications}
              hasUnreadNotifications={hasUnreadNotifications}
            />
          </View>
        )}
      </View>

      {/* Bottom Tab Bar (shown when not viewing hairstyle detail, service detail, staff detail, or review screen) */}
      {!selectedHairStyle && !selectedServiceDetail && !isReviewOpen && !selectedStaff && (
        isAdminRole ? (
          <AdminBottomTabBar
            currentTab={adminTab}
            onTabChange={setAdminTab}
          />
        ) : isStaffRole ? (
          <StaffBottomTabBar
            currentTab={staffTab}
            onTabChange={setStaffTab}
          />
        ) : (
          <BottomTabBar
            currentTab={currentTab}
            onTabChange={(tab) => {
              if (tab === 'booking' && !requireAuth('đặt lịch hẹn')) {
                return;
              }
              setIsReviewOpen(false);
              setIsStaffsOpen(false);
              setSelectedStaff(null);
              setCurrentTab(tab);
              setSelectedHairStyle(null);
              setSelectedServiceDetail(null);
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
        onSwitchToAdmin={handleSwitchToAdminRole}
        onLogout={handleLogout}
      />

      {/* AI Try-On Modal — key theo userId để cô lập hoàn toàn state khi đăng xuất / đổi tài khoản */}
      <AITryOnModal
        key={`ai-try-on-${currentUser?.id ?? 'guest'}`}
        visible={aiTryOnTarget !== null}
        hairStyle={aiTryOnTarget}
        initialViewMode={aiTryOnViewMode}
        isLoggedIn={Boolean(currentUser)}
        consultationMode={isStaffRole || isAdminRole}
        onRequireLogin={(featureName) => requireAuth(featureName)}
        onSelectConsultationResult={(hs, opts, rec) => {
          setAiTryOnTarget(null);
          setConsultationAIResult({
            hairStyle: hs,
            customOptions: opts,
            result: rec,
            nonce: Date.now(),
          });
        }}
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
          setSelectedServiceDetail(null);
          setCurrentTab('hairstyles');
          setSelectedHairStyle(hs);
        }}
        onSelectService={(svc) => {
          setIsReviewOpen(false);
          setIsStaffsOpen(false);
          setSelectedStaff(null);
          setSelectedHairStyle(null);
          setCurrentTab('services');
          setSelectedServiceDetail(svc);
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
