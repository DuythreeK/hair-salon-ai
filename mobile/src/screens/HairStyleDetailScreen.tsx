import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Alert,
} from 'react-native';
import { HairStyleItem } from '../types/hairstyle';
import { useToast } from '../components/Toast';
import { HairstyleAvatar } from '../components/HairstyleAvatar';
import { FloatingBookingButton } from '../components/FloatingBookingButton';

interface HairStyleDetailScreenProps {
  hairStyle: HairStyleItem;
  onBack: () => void;
  onBookPress: (hairStyle: HairStyleItem, serviceName?: string) => void;
  onTryAIPress: (hairStyle: HairStyleItem) => void;
}

export const HairStyleDetailScreen: React.FC<HairStyleDetailScreenProps> = ({
  hairStyle,
  onBack,
  onBookPress,
  onTryAIPress,
}) => {
  const toast = useToast();
  const [selectedService, setSelectedService] = useState<string | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<string | null>(null);

  const handleSelectService = (service: string) => {
    setSelectedService(service === selectedService ? null : service);
  };

  const handleSelectStaff = (staffId: string) => {
    setSelectedStaff(staffId === selectedStaff ? null : staffId);
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar barStyle="light-content" />

      {/* Top Navigation */}
      <View style={styles.navBar}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onBack}
          activeOpacity={0.7}
        >
          <Text style={styles.backArrow}>‹</Text>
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

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Hairstyle Hero Image Card */}
        <View style={styles.heroCard}>
          <HairstyleAvatar type={hairStyle.avatarType} size={190} />
        </View>

        {/* Hairstyle Detail Info Card */}
        <View style={styles.detailCard}>
          {/* Tag Pill */}
          <View style={styles.tagPill}>
            <Text style={styles.tagPillText}>{hairStyle.tagLabel}</Text>
          </View>

          {/* Title & Description */}
          <Text style={styles.title}>{hairStyle.name}</Text>
          <Text style={styles.description}>{hairStyle.description}</Text>

          {/* 3-Column Specs: Khuôn mặt | Độ dài | Giá từ */}
          <View style={styles.specsRow}>
            <View style={styles.specCol}>
              <Text style={styles.specLabel}>Khuôn mặt</Text>
              <Text style={styles.specValue}>{hairStyle.faceShape}</Text>
            </View>

            <View style={styles.specCol}>
              <Text style={styles.specLabel}>Độ dài</Text>
              <Text style={styles.specValue}>{hairStyle.lengthDetail}</Text>
            </View>

            <View style={styles.specCol}>
              <Text style={styles.specLabel}>Giá từ</Text>
              <Text style={styles.specPrice}>
                {hairStyle.priceFromFormatted}
              </Text>
            </View>
          </View>

          {/* Section: Dịch vụ liên quan */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Dịch vụ liên quan</Text>
            <View style={styles.relatedServicesRow}>
              {hairStyle.relatedServices.map((service, index) => {
                const isSelected = selectedService === service;
                return (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.servicePill,
                      isSelected && styles.servicePillActive,
                    ]}
                    onPress={() => handleSelectService(service)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.servicePillText,
                        isSelected && styles.servicePillTextActive,
                      ]}
                    >
                      {service}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Section: Nhân viên chuyên môn */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Nhân viên chuyên môn</Text>
            <View style={styles.staffGrid}>
              {hairStyle.experiencedStaff.map((staff) => {
                const isSelected = selectedStaff === staff.id;
                return (
                  <TouchableOpacity
                    key={staff.id}
                    style={[
                      styles.staffItem,
                      isSelected && styles.staffItemActive,
                    ]}
                    onPress={() => handleSelectStaff(staff.id)}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.staffAvatar,
                        { backgroundColor: staff.avatarColor + '30' },
                      ]}
                    >
                      <Text style={styles.staffAvatarIcon}>
                        {staff.hairType === 'layer'
                          ? '👩'
                          : staff.hairType === 'curly'
                          ? '👱‍♀️'
                          : '👨'}
                      </Text>
                    </View>
                    <Text style={styles.staffName} numberOfLines={1}>
                      {staff.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Bottom Action Buttons */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.bookBtn}
              onPress={() => onBookPress(hairStyle, selectedService || undefined)}
              activeOpacity={0.85}
            >
              <Text style={styles.bookBtnText}>Đặt lịch kiểu này</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.aiBtn}
              onPress={() => onTryAIPress(hairStyle)}
              activeOpacity={0.85}
            >
              <Text style={styles.aiBtnText}>✨ Thử bằng AI</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Floating Action Button */}
      <FloatingBookingButton
        onPress={() => onBookPress(hairStyle, selectedService || undefined)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0A1325',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    height: 56,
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
  backArrow: {
    fontSize: 26,
    color: '#FFFFFF',
    fontWeight: '300',
    marginTop: -2,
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
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 80,
  },
  heroCard: {
    backgroundColor: '#152542',
    borderRadius: 22,
    height: 250,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#1E3254',
    overflow: 'hidden',
  },
  detailCard: {
    backgroundColor: '#122038',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#1D2F4E',
    padding: 18,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 5,
  },
  tagPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    marginBottom: 10,
  },
  tagPillText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
    marginBottom: 6,
  },
  description: {
    fontSize: 13.5,
    color: '#8E9CAE',
    lineHeight: 20,
    marginBottom: 18,
  },
  specsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#1A2944',
  },
  specCol: {
    flex: 1,
  },
  specLabel: {
    fontSize: 12,
    color: '#8E9CAE',
    marginBottom: 4,
  },
  specValue: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  specPrice: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#38BDF8',
  },
  sectionBlock: {
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 10,
  },
  relatedServicesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  servicePill: {
    backgroundColor: '#0E192D',
    borderWidth: 1,
    borderColor: '#1D2F4E',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  servicePillActive: {
    backgroundColor: '#2563EB',
    borderColor: '#3B82F6',
  },
  servicePillText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  servicePillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  staffGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  staffItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0E192D',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1A2B46',
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  staffItemActive: {
    borderColor: '#3B82F6',
    backgroundColor: '#1E2F4E',
  },
  staffAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  staffAvatarIcon: {
    fontSize: 16,
  },
  staffName: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 24,
  },
  bookBtn: {
    flex: 1.25,
    backgroundColor: '#3B82F6',
    paddingVertical: 12,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  bookBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  aiBtn: {
    flex: 1,
    backgroundColor: '#0E192D',
    borderWidth: 1.2,
    borderColor: '#2563EB',
    paddingVertical: 12,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiBtnText: {
    color: '#38BDF8',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
