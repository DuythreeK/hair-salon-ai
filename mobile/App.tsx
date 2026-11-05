import React, { useState } from 'react';
import { View, StyleSheet, StatusBar, Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ServicesScreen } from './src/screens/ServicesScreen';
import { HairStylesScreen } from './src/screens/HairStylesScreen';
import { HairStyleDetailScreen } from './src/screens/HairStyleDetailScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { BottomTabBar, MainTabType } from './src/components/BottomTabBar';
import { AITryOnModal } from './src/components/AITryOnModal';
import { BookingModal } from './src/components/BookingModal';
import { HairStyleItem } from './src/types/hairstyle';
import { ServiceItem } from './src/types/service';
import { AuthUser } from './src/types/auth';

const DEMO_USER: AuthUser = {
  id: '1',
  fullName: 'Nguyễn Thị Mai',
  email: 'mai.nguyen@gmail.com',
  phoneNumber: '0901 234 567',
  role: 'CUSTOMER',
  membershipLevel: 'Vàng',
  customerId: '1',
};

function App() {
  const [currentTab, setCurrentTab] = useState<MainTabType>('profile');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(DEMO_USER);

  const [selectedHairStyle, setSelectedHairStyle] =
    useState<HairStyleItem | null>(null);
  const [aiTryOnTarget, setAiTryOnTarget] = useState<HairStyleItem | null>(
    null,
  );
  const [bookingService, setBookingService] = useState<ServiceItem | null>(
    null,
  );

  const handleSelectHairStyle = (item: HairStyleItem) => {
    setSelectedHairStyle(item);
  };

  const handleBackFromDetail = () => {
    setSelectedHairStyle(null);
  };

  const handleTryAI = (item: HairStyleItem) => {
    setAiTryOnTarget(item);
  };

  const handleBookFromHairStyle = (
    item: HairStyleItem,
    serviceName?: string,
  ) => {
    const bookingItem: ServiceItem = {
      id: 'hs_booking_' + item.id,
      name: serviceName ? `${item.name} (${serviceName})` : item.name,
      category: 'cut',
      categoryName: item.genderLabel,
      durationMinutes: 60,
      price: item.priceFrom,
      priceFormatted: item.priceFromFormatted,
      iconType: 'scissors',
      description: item.description,
    };
    setBookingService(bookingItem);
  };

  const handleOpenBookingModal = () => {
    setBookingService({
      id: 'quick_book',
      name: 'Dịch vụ Salon tổng hợp',
      category: 'cut',
      categoryName: 'Cắt tóc',
      durationMinutes: 45,
      price: 150000,
      priceFormatted: '150.000đ',
      iconType: 'scissors',
      description: 'Đặt lịch nhanh để nhân viên liên hệ tư vấn',
    });
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />

      <View style={styles.container}>
        {/* Main Content Area */}
        <View style={styles.screenContainer}>
          {currentTab === 'services' ? (
            <ServicesScreen />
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
                onBookPress={handleOpenBookingModal}
              />
            )
          ) : currentUser ? (
            /* Tab: Profile (Logged in) */
            <ProfileScreen
              user={currentUser}
              onProfileUpdated={(updated) => setCurrentUser(updated)}
              onLogout={() => {
                setCurrentUser(null);
                setAuthMode('login');
              }}
              onBookingPress={handleOpenBookingModal}
              onMenuPress={() =>
                Alert.alert('Menu', 'Hair Salon AI - Đặt lịch & Chăm sóc tóc')
              }
            />
          ) : authMode === 'register' ? (
            /* Tab: Register */
            <RegisterScreen
              onSuccess={(user) => {
                setCurrentUser(user);
              }}
              onNavigateToLogin={() => setAuthMode('login')}
              onBookingPress={handleOpenBookingModal}
              onMenuPress={() =>
                Alert.alert('Menu', 'Hair Salon AI - Đặt lịch & Chăm sóc tóc')
              }
            />
          ) : (
            /* Tab: Login */
            <LoginScreen
              onSuccess={(user) => {
                setCurrentUser(user);
              }}
              onNavigateToRegister={() => setAuthMode('register')}
              onBookingPress={handleOpenBookingModal}
              onMenuPress={() =>
                Alert.alert('Menu', 'Hair Salon AI - Đặt lịch & Chăm sóc tóc')
              }
            />
          )}
        </View>

        {/* Bottom Tab Bar (shown when not viewing hairstyle detail) */}
        {!selectedHairStyle && (
          <BottomTabBar
            currentTab={currentTab}
            onTabChange={(tab) => {
              setCurrentTab(tab);
              setSelectedHairStyle(null);
            }}
          />
        )}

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

        {/* Booking Confirmation Modal */}
        <BookingModal
          visible={bookingService !== null}
          service={bookingService}
          onClose={() => setBookingService(null)}
          onConfirm={(svc) => {
            setBookingService(null);
            Alert.alert(
              'Đặt lịch thành công',
              `Bạn đã đăng ký "${svc.name}". Stylist sẽ liên hệ xác nhận lịch hẹn!`,
            );
          }}
        />
      </View>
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
