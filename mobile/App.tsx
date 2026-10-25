import React, { useState } from 'react';
import { View, StyleSheet, StatusBar, Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ServicesScreen } from './src/screens/ServicesScreen';
import { HairStylesScreen } from './src/screens/HairStylesScreen';
import { HairStyleDetailScreen } from './src/screens/HairStyleDetailScreen';
import { BottomTabBar, MainTabType } from './src/components/BottomTabBar';
import { AITryOnModal } from './src/components/AITryOnModal';
import { BookingModal } from './src/components/BookingModal';
import { HairStyleItem } from './src/types/hairstyle';
import { ServiceItem } from './src/types/service';

function App() {
  const [currentTab, setCurrentTab] = useState<MainTabType>('hairstyles');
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
    // Generate a quick booking service item
    const bookingItem: ServiceItem = {
      id: 'hs_booking_' + item.id,
      name: serviceName ? `${item.name} (${serviceName})` : item.name,
      category: item.genderCategory === 'MALE' ? 'cut' : 'cut',
      categoryName: item.genderLabel,
      durationMinutes: 60,
      price: item.priceFrom,
      priceFormatted: item.priceFromFormatted,
      iconType: 'scissors',
      description: item.description,
    };
    setBookingService(bookingItem);
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />

      <View style={styles.container}>
        {/* Main Content Area */}
        <View style={styles.screenContainer}>
          {currentTab === 'services' ? (
            <ServicesScreen />
          ) : selectedHairStyle ? (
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
              onBookPress={() =>
                Alert.alert(
                  'Đặt lịch hẹn nhanh',
                  'Chọn kiểu tóc để tiếp tục đặt lịch cùng stylist chuyên môn!',
                )
              }
            />
          )}
        </View>

        {/* Bottom Tab Bar (shown when not in detail screen) */}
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
              `Bạn đã đăng ký kiểu tóc "${svc.name}". Stylist sẽ liên hệ xác nhận lịch hẹn!`,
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
    backgroundColor: '#0A1325',
  },
  screenContainer: {
    flex: 1,
  },
});

export default App;
