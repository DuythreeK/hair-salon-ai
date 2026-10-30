import React, { useState } from 'react';
import { View, StyleSheet, StatusBar, Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ServicesScreen } from './src/screens/ServicesScreen';
import { HairStylesScreen } from './src/screens/HairStylesScreen';
import { HairStyleDetailScreen } from './src/screens/HairStyleDetailScreen';
import { StaffsScreen } from './src/screens/StaffsScreen';
import { StaffDetailScreen } from './src/screens/StaffDetailScreen';
import { BottomTabBar, MainTabType } from './src/components/BottomTabBar';
import { AITryOnModal } from './src/components/AITryOnModal';
import { BookingModal } from './src/components/BookingModal';
import { HairStyleItem } from './src/types/hairstyle';
import { ServiceItem } from './src/types/service';
import { StaffItem } from './src/types/staff';

function App() {
  const [currentTab, setCurrentTab] = useState<MainTabType>('staffs');
  const [selectedHairStyle, setSelectedHairStyle] =
    useState<HairStyleItem | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<StaffItem | null>(null);
  const [aiTryOnTarget, setAiTryOnTarget] = useState<HairStyleItem | null>(
    null,
  );
  const [bookingService, setBookingService] = useState<ServiceItem | null>(
    null,
  );

  const handleSelectHairStyle = (item: HairStyleItem) => {
    setSelectedHairStyle(item);
  };

  const handleBackFromHairStyleDetail = () => {
    setSelectedHairStyle(null);
  };

  const handleSelectStaff = (staff: StaffItem) => {
    setSelectedStaff(staff);
  };

  const handleBackFromStaffDetail = () => {
    setSelectedStaff(null);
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

  const handleBookStaff = (staff: StaffItem) => {
    const bookingItem: ServiceItem = {
      id: 'staff_booking_' + staff.id,
      name: `Đặt lịch cùng ${staff.fullName} (${staff.title})`,
      category: 'styling',
      categoryName: 'Chuyên gia Stylist',
      durationMinutes: 60,
      price: 200000,
      priceFormatted: '200.000đ',
      iconType: 'barber',
      description: staff.bio,
    };
    setBookingService(bookingItem);
  };

  const isDetailViewActive = selectedHairStyle !== null || selectedStaff !== null;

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
                onBack={handleBackFromHairStyleDetail}
                onBookPress={handleBookFromHairStyle}
                onTryAIPress={handleTryAI}
              />
            ) : (
              <HairStylesScreen
                onSelectHairStyle={handleSelectHairStyle}
                onTryAI={handleTryAI}
                onBookPress={() =>
                  Alert.alert(
                    'Đặt lịch hẹn nhanh',
                    'Chọn kiểu tóc để tiếp tục đặt lịch cùng stylist chuyên môn!',
                  )
                }
              />
            )
          ) : selectedStaff ? (
            <StaffDetailScreen
              staffItem={selectedStaff}
              onBack={handleBackFromStaffDetail}
              onBookStaff={handleBookStaff}
            />
          ) : (
            <StaffsScreen
              onSelectStaff={handleSelectStaff}
              onOpenBooking={() =>
                Alert.alert(
                  'Đặt lịch hẹn salon',
                  'Vui lòng chọn Stylist yêu thích hoặc kiểu tóc để đặt lịch nhé!',
                )
              }
            />
          )}
        </View>

        {/* Bottom Tab Bar (shown when not in detail screen) */}
        {!isDetailViewActive && (
          <BottomTabBar
            currentTab={currentTab}
            onTabChange={(tab) => {
              setCurrentTab(tab);
              setSelectedHairStyle(null);
              setSelectedStaff(null);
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
              `Bạn đã đăng ký: "${svc.name}". Salon sẽ liên hệ quý khách trong ít phút!`,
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
    backgroundColor: '#07101E',
  },
  screenContainer: {
    flex: 1,
  },
});

export default App;
