import React, { useState } from 'react';
import { View, StyleSheet, StatusBar, Platform } from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { HomeScreen } from './src/screens/HomeScreen';
import { ServicesScreen } from './src/screens/ServicesScreen';
import { HairStylesScreen } from './src/screens/HairStylesScreen';
import { HairStyleDetailScreen } from './src/screens/HairStyleDetailScreen';
import { BookingScreen, BookingViewMode } from './src/screens/BookingScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
<<<<<<< HEAD
import { ReviewScreen } from './src/screens/ReviewScreen';
=======
>>>>>>> origin/dev
import { BottomTabBar, MainTabType } from './src/components/BottomTabBar';
import { SidebarDrawer } from './src/components/SidebarDrawer';
import { AITryOnModal } from './src/components/AITryOnModal';
import { HairStyleItem } from './src/types/hairstyle';
import { ServiceItem } from './src/types/service';
import { AuthUser } from './src/types/auth';
<<<<<<< HEAD
import { AppointmentRecord } from './src/types/booking';
=======
>>>>>>> origin/dev
import { MOCK_HAIRSTYLES } from './src/services/mockHairstyles';
import { ToastProvider, useToast } from './src/components/Toast';
import { DialogProvider } from './src/components/CustomDialog';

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
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(DEMO_USER);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [bookingInitialMode, setBookingInitialMode] =
    useState<BookingViewMode>('wizard');

  const [selectedHairStyle, setSelectedHairStyle] =
    useState<HairStyleItem | null>(null);
  const [aiTryOnTarget, setAiTryOnTarget] = useState<HairStyleItem | null>(
    null,
  );
  const [initialBookingService, setInitialBookingService] =
    useState<ServiceItem | null>(null);
<<<<<<< HEAD
  const [isReviewOpen, setIsReviewOpen] = useState<boolean>(false);
  const [reviewTargetAppt, setReviewTargetAppt] =
    useState<AppointmentRecord | null>(null);

  const handleOpenReview = (appt?: AppointmentRecord | null) => {
    setSelectedHairStyle(null);
    setReviewTargetAppt(appt || null);
    setIsReviewOpen(true);
  };
=======
>>>>>>> origin/dev

  const handleSelectHairStyle = (item: HairStyleItem) => {
    setSelectedHairStyle(item);
  };

  const handleBackFromDetail = () => {
    setSelectedHairStyle(null);
  };

  const handleTryAI = (item: HairStyleItem) => {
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
    serviceName?: string,
  ) => {
    const bookingItem: ServiceItem = {
      id: 'hs_booking_' + item.id,
      name: serviceName || 'Cắt tóc nữ',
      category: 'cut',
      categoryName: item.genderLabel,
      durationMinutes: 45,
      price: item.priceFrom,
      priceFormatted: item.priceFromFormatted,
      iconType: 'scissors',
      description: item.description,
    };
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

  const handleSidebarNavigate = (
<<<<<<< HEAD
    target:
      | 'home'
      | 'services'
      | 'hairstyles'
      | 'booking'
      | 'profile'
      | 'my_appointments'
      | 'reviews',
  ) => {
    setIsSidebarOpen(false);
    setSelectedHairStyle(null);
    if (target === 'reviews') {
      handleOpenReview(null);
    } else if (target === 'my_appointments') {
      setIsReviewOpen(false);
      handleOpenAppointments();
    } else {
      setIsReviewOpen(false);
=======
    target: 'home' | 'services' | 'hairstyles' | 'booking' | 'profile' | 'my_appointments',
  ) => {
    setIsSidebarOpen(false);
    setSelectedHairStyle(null);
    if (target === 'my_appointments') {
      handleOpenAppointments();
    } else {
>>>>>>> origin/dev
      setBookingInitialMode('wizard');
      setCurrentTab(target);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: topPadding }]}>
      <StatusBar barStyle="light-content" />

      {/* Main Content Area */}
      <View style={styles.screenContainer}>
<<<<<<< HEAD
        {isReviewOpen ? (
          <ReviewScreen
            appointment={reviewTargetAppt}
            user={currentUser}
            onBack={() => setIsReviewOpen(false)}
            onMenuPress={() => setIsSidebarOpen(true)}
            onNavigateBooking={() => {
              setIsReviewOpen(false);
              handleOpenBookingFlow();
            }}
          />
        ) : currentTab === 'home' ? (
=======
        {currentTab === 'home' ? (
>>>>>>> origin/dev
          <HomeScreen
            onMenuPress={() => setIsSidebarOpen(true)}
            onOpenAppointments={handleOpenAppointments}
            onOpenBooking={handleOpenBookingFlow}
            onOpenAIModal={() => setAiTryOnTarget(MOCK_HAIRSTYLES[0])}
            onSeeAllServices={() => setCurrentTab('services')}
            onSeeAllHairstyles={() => setCurrentTab('hairstyles')}
            onSelectService={handleStartBookingWithService}
            onSelectHairstyle={handleSelectHairStyle}
          />
        ) : currentTab === 'services' ? (
          <ServicesScreen
            onStartBooking={handleStartBookingWithService}
            onMenuPress={() => setIsSidebarOpen(true)}
          />
        ) : currentTab === 'hairstyles' ? (
          selectedHairStyle ? (
            <HairStyleDetailScreen
              hairStyle={selectedHairStyle}
              onBack={handleBackFromDetail}
              onBookPress={handleBookFromHairStyle}
              onTryAIPress={handleTryAI}
            />
          ) : (
            <HairStylesScreen
              onSelectHairStyle={handleSelectHairStyle}
              onTryAI={handleTryAI}
              onBookPress={handleOpenBookingFlow}
              onMenuPress={() => setIsSidebarOpen(true)}
            />
          )
        ) : currentTab === 'booking' ? (
          <BookingScreen
            user={currentUser}
            initialService={initialBookingService}
            initialViewMode={bookingInitialMode}
            onMenuPress={() => setIsSidebarOpen(true)}
            onClearInitialService={() => setInitialBookingService(null)}
            onNavigateHome={() => setCurrentTab('home')}
<<<<<<< HEAD
            onOpenReview={handleOpenReview}
=======
>>>>>>> origin/dev
          />
        ) : currentUser ? (
          /* Tab: Profile (Logged in) */
          <ProfileScreen
            user={currentUser}
            onProfileUpdated={(updated) => setCurrentUser(updated)}
            onLogout={() => {
              setCurrentUser(null);
              setAuthMode('login');
            }}
            onBookingPress={handleOpenBookingFlow}
            onMenuPress={() => setIsSidebarOpen(true)}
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
          />
        )}
      </View>

<<<<<<< HEAD
      {/* Bottom Tab Bar (shown when not viewing hairstyle detail or review screen) */}
      {!selectedHairStyle && !isReviewOpen && (
        <BottomTabBar
          currentTab={currentTab}
          onTabChange={(tab) => {
            setIsReviewOpen(false);
=======
      {/* Bottom Tab Bar (shown when not viewing hairstyle detail) */}
      {!selectedHairStyle && (
        <BottomTabBar
          currentTab={currentTab}
          onTabChange={(tab) => {
>>>>>>> origin/dev
            setCurrentTab(tab);
            setSelectedHairStyle(null);
            if (tab === 'booking') {
              setBookingInitialMode('wizard');
            }
          }}
        />
      )}

      {/* Sidebar Drawer Navigation */}
      <SidebarDrawer
        visible={isSidebarOpen}
        user={currentUser}
        onClose={() => setIsSidebarOpen(false)}
        onNavigate={handleSidebarNavigate}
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
        onClose={() => setAiTryOnTarget(null)}
        onBookNow={(hs) => {
          setAiTryOnTarget(null);
          handleBookFromHairStyle(hs);
        }}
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
