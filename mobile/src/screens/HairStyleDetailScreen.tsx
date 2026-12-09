import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Modal,
} from 'react-native';
import axios from 'axios';
import { HairStyleItem } from '../types/hairstyle';
import { ServiceItem } from '../types/service';
import {
  API_BASE_URL,
  fetchServices,
  groupServicesByCategory,
} from '../services/api';
import { useToast } from '../components/Toast';
import { HairstyleAvatar } from '../components/HairstyleAvatar';
import { StaffAvatar } from '../components/StaffAvatar';
import { FloatingBookingButton } from '../components/FloatingBookingButton';
import { AppIcon } from '../components/AppIcon';

interface DbSpecializedStaff {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  experienceYears: number;
  ratingAvg: number;
}

interface HairStyleDetailScreenProps {
  hairStyle: HairStyleItem;
  onBack: () => void;
  onBookPress: (hairStyle: HairStyleItem, services?: ServiceItem[]) => void;
  onTryAIPress: (hairStyle: HairStyleItem) => void;
  onNotificationPress?: () => void;
  hasUnreadNotifications?: boolean;
}

function pickRelatedServicesForHairStyle(
  hairStyle: HairStyleItem,
  allServices: ServiceItem[],
): ServiceItem[] {
  if (allServices.length === 0) return [];

  const lowerName = hairStyle.name.toLowerCase();
  const isMale = hairStyle.genderCategory === 'MALE';
  const isFemale = hairStyle.genderCategory === 'FEMALE';

  const scored = allServices.map((svc) => {
    const svcLower = svc.name.toLowerCase();
    let score = 0;

    if (lowerName.includes('undercut') && svcLower.includes('undercut')) score += 100;
    if (lowerName.includes('fade') && svcLower.includes('fade')) score += 100;
    if (lowerName.includes('bob') && svcLower.includes('bob')) score += 100;
    if (lowerName.includes('mullet') && svcLower.includes('mullet')) score += 100;
    if (lowerName.includes('layer') && svcLower.includes('layer')) {
      if (isMale && svcLower.includes('nam')) score += 100;
      else if (isFemale && svcLower.includes('nữ')) score += 100;
      else score += 60;
    }
    if (
      (lowerName.includes('xoăn') || lowerName.includes('sóng')) &&
      (svcLower.includes('xoăn') || svcLower.includes('uốn'))
    ) {
      score += 85;
    }
    if (lowerName.includes('bob') && svcLower.includes('duỗi cúp')) score += 80;
    if (lowerName.includes('undercut') && svcLower.includes('fade')) score += 70;
    if (lowerName.includes('layer') && svcLower.includes('uốn phồng')) score += 65;
    if (
      lowerName.includes('mullet') &&
      (svcLower.includes('uốn phồng') || svcLower.includes('balayage'))
    ) {
      score += 65;
    }
    if (
      lowerName.includes('búi') &&
      (svcLower.includes('dự tiệc') || svcLower.includes('cô dâu'))
    ) {
      score += 90;
    }

    if (isMale) {
      if (svcLower.includes('nam')) score += 35;
      if (
        svcLower.includes('nữ') ||
        svcLower.includes('cô dâu') ||
        svcLower.includes('duỗi cúp')
      ) {
        score -= 60;
      }
    } else if (isFemale) {
      if (svcLower.includes('nữ')) score += 35;
      if (
        svcLower.includes('nam') ||
        svcLower.includes('fade') ||
        svcLower.includes('undercut')
      ) {
        score -= 60;
      }
    }

    if (svc.category === 'dye') score += 20;
    if (svc.category === 'treatment') score += 18;
    if (svc.category === 'shampoo') score += 10;

    return { svc, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored
    .filter((entry) => entry.score > 0)
    .slice(0, 4)
    .map((entry) => entry.svc);
}

export const HairStyleDetailScreen: React.FC<HairStyleDetailScreenProps> = ({
  hairStyle,
  onBack,
  onBookPress,
  onTryAIPress,
  onNotificationPress,
  hasUnreadNotifications = false,
}) => {
  const toast = useToast();
  const [fetchedServices, setFetchedServices] = useState<ServiceItem[]>([]);
  const [loadingServices, setLoadingServices] = useState<boolean>(
    !(hairStyle.relatedServiceItems && hairStyle.relatedServiceItems.length > 0),
  );
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(
    null,
  );
  const [selectedStaff, setSelectedStaff] = useState<string | null>(null);
  const [dbStaffList, setDbStaffList] = useState<DbSpecializedStaff[]>([]);
  const [loadingStaff, setLoadingStaff] = useState<boolean>(true);
  const [isServicePickerVisible, setIsServicePickerVisible] =
    useState<boolean>(false);
  const [modalSelectedIds, setModalSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    let mounted = true;
    setLoadingStaff(true);
    axios
      .get(`${API_BASE_URL}/staffs`, { timeout: 4500 })
      .then((res) => {
        if (!mounted) return;
        const rawList = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data?.data)
          ? res.data.data
          : [];
        const targetId = String(hairStyle.id);
        const matched: DbSpecializedStaff[] = rawList
          .filter((st: any) => {
            const byIds =
              Array.isArray(st.skillHairStyleIds) &&
              st.skillHairStyleIds.some((id: any) => String(id) === targetId);
            const byObjs =
              Array.isArray(st.specializedHairStyles) &&
              st.specializedHairStyles.some(
                (hs: any) => String(hs.id) === targetId,
              );
            return byIds || byObjs;
          })
          .map((st: any) => ({
            id: String(st.id),
            fullName: st.fullName || `Nhân viên #${st.id}`,
            avatarUrl: st.avatarUrl || null,
            experienceYears: Number(st.experienceYears || 0),
            ratingAvg: Number(st.ratingAvg || 4.8),
          }));
        setDbStaffList(matched);
      })
      .catch(() => {
        if (mounted) {
          setDbStaffList([]);
        }
      })
      .finally(() => {
        if (mounted) {
          setLoadingStaff(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [hairStyle.id]);

  useEffect(() => {
    if (
      hairStyle.relatedServiceItems &&
      hairStyle.relatedServiceItems.length > 0
    ) {
      setLoadingServices(false);
      return;
    }

    let mounted = true;
    setLoadingServices(true);
    fetchServices({ page: 1, limit: 50 })
      .then((res) => {
        if (mounted) {
          setFetchedServices(res.data || []);
        }
      })
      .finally(() => {
        if (mounted) {
          setLoadingServices(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [hairStyle.id, hairStyle.relatedServiceItems]);

  const relatedDbServices = useMemo(() => {
    if (
      hairStyle.relatedServiceItems &&
      hairStyle.relatedServiceItems.length > 0
    ) {
      return hairStyle.relatedServiceItems;
    }
    return pickRelatedServicesForHairStyle(hairStyle, fetchedServices);
  }, [hairStyle, fetchedServices]);

  const handleSelectService = (service: ServiceItem) => {
    setSelectedService((prev) => (prev?.id === service.id ? null : service));
  };

  const handleSelectStaff = (staffId: string) => {
    setSelectedStaff(staffId === selectedStaff ? null : staffId);
  };

  const handleOpenServicePicker = () => {
    if (relatedDbServices.length === 0) {
      onBookPress(hairStyle, undefined);
      return;
    }
    if (selectedService) {
      setModalSelectedIds([selectedService.id]);
    } else {
      setModalSelectedIds([relatedDbServices[0].id]);
    }
    setIsServicePickerVisible(true);
  };

  const groupedRelatedServices = useMemo(
    () => groupServicesByCategory(relatedDbServices),
    [relatedDbServices],
  );

  const isAllSelected =
    groupedRelatedServices.length > 0 &&
    groupedRelatedServices.every((group) =>
      group.services.some((svc) => modalSelectedIds.includes(svc.id)),
    );

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setModalSelectedIds([]);
    } else {
      // Chọn 1 dịch vụ đại diện cho mỗi nhóm category (không chọn 2 trong cùng 1 category)
      setModalSelectedIds(
        groupedRelatedServices
          .map((group) => {
            const alreadyChosen = group.services.find((svc) =>
              modalSelectedIds.includes(svc.id),
            );
            return alreadyChosen ? alreadyChosen.id : group.services[0]?.id;
          })
          .filter((id): id is string => Boolean(id)),
      );
    }
  };

  const handleToggleModalService = (serviceId: string) => {
    const target = relatedDbServices.find((svc) => svc.id === serviceId);
    const targetCategory = target?.category || 'other';

    setModalSelectedIds((prev) => {
      if (prev.includes(serviceId)) {
        return prev.filter((id) => id !== serviceId);
      }
      // Bỏ chọn dịch vụ khác cùng category (mỗi category chỉ chọn tối đa 1)
      const filtered = prev.filter((id) => {
        const existing = relatedDbServices.find((svc) => svc.id === id);
        return (existing?.category || 'other') !== targetCategory;
      });
      return [...filtered, serviceId];
    });
  };

  const modalSelectedServices = useMemo(
    () => relatedDbServices.filter((svc) => modalSelectedIds.includes(svc.id)),
    [relatedDbServices, modalSelectedIds],
  );

  const modalTotalPriceFormatted = useMemo(() => {
    const total = modalSelectedServices.reduce((sum, s) => sum + s.price, 0);
    return `${Math.round(total).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ`;
  }, [modalSelectedServices]);

  const handleConfirmBookWithServices = () => {
    if (modalSelectedServices.length === 0) {
      toast.info(
        'Vui lòng chọn ít nhất 1 dịch vụ đi kèm để tiếp tục đặt lịch.',
        'Chưa chọn dịch vụ',
      );
      return;
    }
    setIsServicePickerVisible(false);
    onBookPress(hairStyle, modalSelectedServices);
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
          onPress={
            onNotificationPress ||
            (() => toast.info('Bạn có 1 thông báo mới từ salon!', 'Thông báo'))
          }
          activeOpacity={0.7}
        >
          <AppIcon name="bell" size={18} color="#94A3B8" />
          {hasUnreadNotifications && <View style={styles.notificationBadge} />}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Hairstyle Hero Image Card */}
        <View style={styles.heroCard}>
          <HairstyleAvatar
            uri={hairStyle.imageUrl}
            type={hairStyle.avatarType}
            size={190}
          />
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
            {loadingServices ? (
              <View style={styles.loadingServicesRow}>
                <ActivityIndicator size="small" color="#38BDF8" />
                <Text style={styles.loadingServicesText}>
                  Đang tải dịch vụ từ hệ thống...
                </Text>
              </View>
            ) : (
              <View style={styles.relatedServicesRow}>
                {relatedDbServices.map((service) => {
                  const isSelected = selectedService?.id === service.id;
                  return (
                    <TouchableOpacity
                      key={service.id}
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
                        {service.name} · {service.priceFormatted}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {/* Section: Nhân viên chuyên môn (từ DB staff_skills) */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Nhân viên chuyên môn</Text>
            {loadingStaff ? (
              <View style={styles.servicesLoadingRow}>
                <ActivityIndicator size="small" color="#3B82F6" />
                <Text style={styles.servicesLoadingText}>
                  Đang tải danh sách nhân viên...
                </Text>
              </View>
            ) : dbStaffList.length === 0 ? (
              <Text style={styles.servicesEmptyText}>
                Chưa có nhân viên chuyên môn được gán cho kiểu tóc này.
              </Text>
            ) : (
              <View style={styles.staffGrid}>
                {dbStaffList.map((staff) => {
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
                      <View style={styles.staffAvatar}>
                        <StaffAvatar
                          avatarUrl={staff.avatarUrl}
                          size={44}
                        />
                      </View>
                      <Text style={styles.staffName} numberOfLines={1}>
                        {staff.fullName}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {/* Bottom Action Buttons */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.bookBtn}
              onPress={handleOpenServicePicker}
              activeOpacity={0.85}
            >
              <Text style={styles.bookBtnText}>Đặt lịch kiểu này</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.aiBtn}
              onPress={() => onTryAIPress(hairStyle)}
              activeOpacity={0.85}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <AppIcon name="sparkle" size={14} color="#60A5FA" />
                <Text style={styles.aiBtnText}>Thử bằng AI</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Floating Action Button */}
      <FloatingBookingButton onPress={handleOpenServicePicker} />

      {/* Modal chọn dịch vụ đi kèm với kiểu tóc */}
      <Modal
        visible={isServicePickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsServicePickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTextWrap}>
                <Text style={styles.modalTitle}>
                  Hãy chọn dịch vụ đi kèm với kiểu tóc
                </Text>
                <Text style={styles.modalSubtitle} numberOfLines={1}>
                  Kiểu tóc: {hairStyle.name}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setIsServicePickerVisible(false)}
                activeOpacity={0.75}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Hàng Chọn tất cả */}
            <TouchableOpacity
              style={styles.selectAllRow}
              onPress={handleToggleSelectAll}
              activeOpacity={0.8}
            >
              <View
                style={[
                  styles.checkbox,
                  isAllSelected && styles.checkboxChecked,
                ]}
              >
                {isAllSelected ? (
                  <Text style={styles.checkboxMark}>✓</Text>
                ) : null}
              </View>
              <Text style={styles.selectAllText}>Chọn tất cả (1/nhóm)</Text>
              <Text style={styles.selectCountBadge}>
                {modalSelectedIds.length}/{groupedRelatedServices.length}
              </Text>
            </TouchableOpacity>

            {/* Danh sách các box dịch vụ liên quan phân vùng theo category */}
            <ScrollView
              style={styles.modalList}
              contentContainerStyle={styles.modalListContent}
              showsVerticalScrollIndicator={false}
            >
              {groupedRelatedServices.map((group) => (
                <View key={group.category} style={styles.modalCategoryGroup}>
                  <View style={styles.modalCategoryHeader}>
                    <Text style={styles.modalCategoryTitle}>{group.title}</Text>
                    <Text style={styles.modalCategoryHint}>Chọn tối đa 1</Text>
                  </View>
                  {group.services.map((svc) => {
                    const isChecked = modalSelectedIds.includes(svc.id);
                    return (
                      <TouchableOpacity
                        key={svc.id}
                        style={[
                          styles.modalServiceBox,
                          isChecked && styles.modalServiceBoxSelected,
                        ]}
                        onPress={() => handleToggleModalService(svc.id)}
                        activeOpacity={0.8}
                      >
                        <View
                          style={[
                            styles.checkbox,
                            isChecked && styles.checkboxChecked,
                          ]}
                        >
                          {isChecked ? (
                            <Text style={styles.checkboxMark}>✓</Text>
                          ) : null}
                        </View>
                        <View style={styles.modalServiceInfo}>
                          <Text style={styles.modalServiceName}>{svc.name}</Text>
                          <Text style={styles.modalServiceMeta}>
                            {svc.durationMinutes} phút
                          </Text>
                        </View>
                        <Text style={styles.modalServicePrice}>
                          {svc.priceFormatted}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </ScrollView>

            {/* Tổng hợp & nút hành động */}
            <View style={styles.modalFooter}>
              <View style={styles.modalSummaryRow}>
                <Text style={styles.modalSummaryLabel}>
                  Đã chọn {modalSelectedServices.length} dịch vụ
                </Text>
                <Text style={styles.modalSummaryPrice}>
                  {modalTotalPriceFormatted}
                </Text>
              </View>

              <View style={styles.modalActionRow}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => setIsServicePickerVisible(false)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.modalCancelBtnText}>Hủy</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.modalConfirmBtn,
                    modalSelectedServices.length === 0 &&
                      styles.modalConfirmBtnDisabled,
                  ]}
                  onPress={handleConfirmBookWithServices}
                  activeOpacity={0.85}
                >
                  <Text style={styles.modalConfirmBtnText}>Đặt lịch</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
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
  loadingServicesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  loadingServicesText: {
    color: '#8E9CAE',
    fontSize: 13,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 11, 23, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '82%',
    backgroundColor: '#111E35',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#1E3459',
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  modalHeaderTextWrap: {
    flex: 1,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '800',
    lineHeight: 22,
  },
  modalSubtitle: {
    color: '#8E9CAE',
    fontSize: 12.5,
    marginTop: 4,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#182A4A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#253D66',
  },
  modalCloseText: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '700',
  },
  selectAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C172B',
    borderWidth: 1,
    borderColor: '#1D3256',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    gap: 10,
  },
  selectAllText: {
    flex: 1,
    color: '#E2E8F0',
    fontSize: 13.5,
    fontWeight: '700',
  },
  selectCountBadge: {
    color: '#38BDF8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  modalList: {
    maxHeight: 290,
  },
  modalListContent: {
    gap: 12,
    paddingBottom: 4,
  },
  modalCategoryGroup: {
    gap: 8,
  },
  modalCategoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  modalCategoryTitle: {
    color: '#93C5FD',
    fontSize: 12.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  modalCategoryHint: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '600',
  },
  modalServiceBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0E192D',
    borderWidth: 1,
    borderColor: '#1D2F4E',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  modalServiceBoxSelected: {
    backgroundColor: 'rgba(37, 99, 235, 0.16)',
    borderColor: '#3B82F6',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#475569',
    backgroundColor: '#0A1325',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  checkboxMark: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  modalServiceInfo: {
    flex: 1,
  },
  modalServiceName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  modalServiceMeta: {
    color: '#8E9CAE',
    fontSize: 12,
  },
  modalServicePrice: {
    color: '#38BDF8',
    fontSize: 13.5,
    fontWeight: '800',
  },
  modalFooter: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#1C2F52',
  },
  modalSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalSummaryLabel: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  modalSummaryPrice: {
    color: '#38BDF8',
    fontSize: 16,
    fontWeight: '800',
  },
  modalActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modalCancelBtn: {
    flex: 0.8,
    backgroundColor: '#0E192D',
    borderWidth: 1,
    borderColor: '#253C63',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtnText: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '700',
  },
  modalConfirmBtn: {
    flex: 1.4,
    backgroundColor: '#3B82F6',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmBtnDisabled: {
    opacity: 0.5,
  },
  modalConfirmBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  servicesLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  servicesLoadingText: {
    color: '#8E9CAE',
    fontSize: 13,
  },
  servicesEmptyText: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 19,
  },
});
