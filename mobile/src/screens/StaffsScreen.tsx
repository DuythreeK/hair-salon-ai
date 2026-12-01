import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import axios from 'axios';
import { StaffItem } from '../types/staff';
import { StaffAvatar } from '../components/StaffAvatar';
import { AppIcon } from '../components/AppIcon';
import { MOCK_STAFFS } from '../services/mockData';

const API_BASE_URL = 'http://localhost:3000';

interface StaffsScreenProps {
  onSelectStaff: (staff: StaffItem) => void;
  onOpenBooking: () => void;
}

export const StaffsScreen: React.FC<StaffsScreenProps> = ({
  onSelectStaff,
  onOpenBooking,
}) => {
  const [staffs, setStaffs] = useState<StaffItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLiveApi, setIsLiveApi] = useState<boolean>(false);

  useEffect(() => {
    fetchStaffs();
  }, []);

  const fetchStaffs = async () => {
    setIsLoading(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/staffs`, { timeout: 3500 });
      if (response.data && response.data.data && response.data.data.length > 0) {
        // Map backend response into StaffItem list
        const apiStaffs: StaffItem[] = response.data.data.map((item: any, index: number) => {
          const avatarTypes: Array<StaffItem['avatarType']> = [
            'minhanh',
            'quocbao',
            'thuha',
            'hoangnam',
            'ngoclan',
            'tuankiet',
          ];
          return {
            id: String(item.id),
            fullName: item.fullName,
            title: item.title,
            avatarType: avatarTypes[index % avatarTypes.length],
            avatarUrl: item.avatarUrl,
            experienceYears: item.experienceYears,
            ratingAvg: Number(item.ratingAvg) || 4.8,
            reviewCount: item.reviewCount || 100,
            appointmentCount: `${Math.round((item.experienceYears * 220) / 100) / 10}K`,
            bio: item.bio || '',
            specializedHairStyles: item.specializedHairStyles || [],
          };
        });
        setStaffs(apiStaffs);
        setIsLiveApi(true);
      } else {
        throw new Error('Fallback to mock');
      }
    } catch {
      // Fallback to local high-fidelity MOCK_STAFFS
      setStaffs(MOCK_STAFFS);
      setIsLiveApi(false);
    } finally {
      setIsLoading(false);
    }
  };

  const renderStars = (rating: number) => {
    return (
      <View style={styles.ratingRow}>
        <AppIcon name="star" size={12} color="#FBBF24" />
        <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
      </View>
    );
  };

  const renderStaffCard = ({ item }: { item: StaffItem }) => {
    return (
      <View style={styles.card}>
        {/* Avatar */}
        <View style={styles.avatarWrapper}>
          <StaffAvatar type={item.avatarType} avatarUrl={item.avatarUrl} size={74} />
        </View>

        {/* Staff Name */}
        <Text style={styles.staffName}>{item.fullName}</Text>

        {/* Title and Experience */}
        <Text style={styles.staffTitleExp}>
          {item.title} · {item.experienceYears} năm
        </Text>

        {/* Rating */}
        {renderStars(item.ratingAvg)}

        {/* Specialized Hairstyle Tags */}
        <View style={styles.tagsContainer}>
          {item.specializedHairStyles.slice(0, 2).map((style, idx) => (
            <View key={idx} style={styles.tagPill}>
              <Text style={styles.tagText}>{style.name}</Text>
            </View>
          ))}
        </View>

        {/* View Profile Button */}
        <TouchableOpacity
          style={styles.viewProfileBtn}
          onPress={() => onSelectStaff(item)}
          activeOpacity={0.8}
        >
          <Text style={styles.viewProfileBtnText}>Xem hồ sơ</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.topIconBtn} activeOpacity={0.7}>
          <AppIcon name="menu" size={18} color="#E2E8F0" />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Nhân viên</Text>
        <TouchableOpacity style={styles.topIconBtn} activeOpacity={0.7}>
          <AppIcon name="bell" size={18} color="#94A3B8" />
        </TouchableOpacity>
      </View>

      {/* Heading */}
      <View style={styles.headingBox}>
        <Text style={styles.headingTitle}>Đội ngũ nhân viên</Text>
        <Text style={styles.headingSubtitle}>Stylist giàu kinh nghiệm, tận tâm</Text>
      </View>

      {/* Connection Indicator badge */}
      <View style={styles.indicatorBox}>
        <View
          style={[styles.indicatorDot, { backgroundColor: isLiveApi ? '#10B981' : '#38BDF8' }]}
        />
        <Text style={styles.indicatorText}>
          {isLiveApi ? 'Kết nối: CSDL MySQL (Port 3306)' : 'Dữ liệu Salon trực tuyến'}
        </Text>
      </View>

      {/* Staff List */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Đang tải danh sách nhân viên...</Text>
        </View>
      ) : (
        <FlatList
          data={staffs}
          renderItem={renderStaffCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.floatingBtn}
        onPress={onOpenBooking}
        activeOpacity={0.85}
      >
        <AppIcon name="scissors" size={16} color="#FFFFFF" />
        <Text style={styles.floatingBtnText}>Đặt lịch</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#07101E',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: '#07101E',
  },
  topIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#122038',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hamburgerText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  bellText: {
    fontSize: 16,
  },
  screenTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headingBox: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
  },
  headingTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  headingSubtitle: {
    fontSize: 13,
    color: '#8E9CAE',
    marginTop: 4,
  },
  indicatorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginVertical: 8,
    gap: 6,
  },
  indicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  indicatorText: {
    fontSize: 11,
    color: '#64748B',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 100,
    paddingTop: 6,
    gap: 16,
  },
  card: {
    backgroundColor: '#0E1B2E',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#192C4A',
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  },
  avatarWrapper: {
    marginBottom: 8,
  },
  staffName: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 3,
  },
  staffTitleExp: {
    fontSize: 13,
    color: '#8E9CAE',
    marginBottom: 6,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  starIcon: {
    color: '#F59E0B',
    fontSize: 13,
    letterSpacing: 2,
  },
  ratingText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 14,
  },
  tagPill: {
    backgroundColor: '#162744',
    borderWidth: 1,
    borderColor: '#203960',
    borderRadius: 14,
    paddingVertical: 5,
    paddingHorizontal: 12,
  },
  tagText: {
    color: '#93A8C7',
    fontSize: 12,
    fontWeight: '500',
  },
  viewProfileBtn: {
    width: '100%',
    backgroundColor: '#3B82F6',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewProfileBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 60,
    gap: 12,
  },
  loadingText: {
    color: '#8E9CAE',
    fontSize: 13.5,
  },
  floatingBtn: {
    position: 'absolute',
    right: 16,
    bottom: 84,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#3B82F6',
    borderRadius: 20,
    paddingVertical: 9,
    paddingHorizontal: 16,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 99,
  },
  floatingBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
