import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Modal,
  Image,
  StatusBar,
} from 'react-native';
import { HairstyleAvatar } from '../components/HairstyleAvatar';
import { FloatingBookingButton } from '../components/FloatingBookingButton';
import { AppIcon } from '../components/AppIcon';
import {
  updateProfileApi,
  changePasswordApi,
  logoutApi,
} from '../services/authApi';
import {
  deleteAITryOnResultApi,
  fetchAITryOnHistoryApi,
} from '../services/aiTryOnApi';
import { MOCK_HAIRSTYLES } from '../services/mockHairstyles';
import { AuthUser } from '../types/auth';
import { AITryOnResultRecord, HairStyleItem } from '../types/hairstyle';
import { useToast } from '../components/Toast';
import { useDialog } from '../components/CustomDialog';

interface ProfileScreenProps {
  user: AuthUser;
  refreshTryOnKey?: number;
  onProfileUpdated: (user: AuthUser) => void;
  onLogout: () => void;
  onBookingPress: () => void;
  onMenuPress?: () => void;
  onNotificationPress?: () => void;
  hasUnreadNotifications?: boolean;
  onBookWithHairStyle?: (
    hairStyle: HairStyleItem,
    suggestedServiceName?: string,
  ) => void;
  onOpenSavedTryOns?: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  user,
  refreshTryOnKey = 0,
  onProfileUpdated,
  onLogout,
  onBookingPress,
  onMenuPress,
  onNotificationPress,
  hasUnreadNotifications = false,
  onBookWithHairStyle,
  onOpenSavedTryOns,
}) => {
  const toast = useToast();
  const dialog = useDialog();
  const [fullName, setFullName] = useState(user.fullName || 'Nguyễn Thị Mai');
  const [phoneNumber, setPhoneNumber] = useState(
    user.phoneNumber || '0901 234 567',
  );
  const [email] = useState(user.email || 'mai.nguyen@gmail.com');
  const [birthDate, setBirthDate] = useState('15/06/1996');
  const [address, setAddress] = useState('123 Nguyễn Huệ, Quận 1, TP.HCM');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);

  // Lịch sử / Kết quả thử kiểu tóc bằng AI đã lưu trong trang cá nhân
  const [tryOnHistory, setTryOnHistory] = useState<AITryOnResultRecord[]>([]);
  const [loadingTryOns, setLoadingTryOns] = useState<boolean>(false);
  const [isAllTryOnsOpen, setIsAllTryOnsOpen] = useState<boolean>(false);
  const [tryOnSearchQuery, setTryOnSearchQuery] = useState<string>('');
  const [tryOnSortOrder, setTryOnSortOrder] = useState<'newest' | 'oldest'>(
    'newest',
  );
  const [viewingTryOn, setViewingTryOn] = useState<AITryOnResultRecord | null>(
    null,
  );
  const [zoomedImage, setZoomedImage] = useState<{
    uri: string;
    label: string;
  } | null>(null);

  const filteredAndSortedTryOns = useMemo(() => {
    const q = tryOnSearchQuery.trim().toLowerCase();
    const filtered = q
      ? tryOnHistory.filter((item) =>
          (item.hairStyleName || '').toLowerCase().includes(q),
        )
      : [...tryOnHistory];

    filtered.sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : Number(a.id) || 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : Number(b.id) || 0;
      return tryOnSortOrder === 'newest' ? timeB - timeA : timeA - timeB;
    });

    return filtered;
  }, [tryOnHistory, tryOnSearchQuery, tryOnSortOrder]);

  const formatTryOnDate = (isoDate?: string): string => {
    if (!isoDate) return 'Đã lưu kết quả AI';
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return 'Đã lưu kết quả AI';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} · ${hh}:${min}`;
  };

  const loadTryOnHistory = useCallback(async () => {
    setLoadingTryOns(true);
    try {
      const items = await fetchAITryOnHistoryApi(true);
      setTryOnHistory(items);
    } catch {
      // Giữ danh sách rỗng nếu chưa có kết nối hoặc chưa có bản ghi
    } finally {
      setLoadingTryOns(false);
    }
  }, []);

  useEffect(() => {
    loadTryOnHistory();
  }, [loadTryOnHistory, refreshTryOnKey]);

  const handleDeleteTryOnItem = (item: AITryOnResultRecord) => {
    dialog.confirm({
      title: 'Xóa kết quả thử tóc AI',
      message: `Bạn có chắc chắn muốn xóa kết quả kiểu "${item.hairStyleName}" khỏi trang cá nhân?`,
      type: 'danger',
      confirmText: 'Xóa',
      cancelText: 'Hủy',
      onConfirm: async () => {
        try {
          await deleteAITryOnResultApi(item.id);
          setTryOnHistory((prev) => prev.filter((r) => r.id !== item.id));
          toast.success(
            'Đã xóa kết quả thử kiểu tóc và ảnh liên quan.',
            'Đã xóa',
          );
        } catch (err: unknown) {
          const msg =
            err instanceof Error ? err.message : 'Xóa kết quả thất bại.';
          toast.error(msg, 'Lỗi');
        }
      },
    });
  };

  const handleBookFromTryOnRecord = (record: AITryOnResultRecord) => {
    if (!onBookWithHairStyle) {
      onBookingPress();
      return;
    }

    const matchedStyle =
      MOCK_HAIRSTYLES.find(
        (h) =>
          h.id === record.hairStyleId ||
          h.name.toLowerCase() === record.hairStyleName.toLowerCase(),
      ) || {
        ...MOCK_HAIRSTYLES[0],
        id: record.hairStyleId,
        name: record.hairStyleName,
        avatarType: record.avatarType || 'layer_nu',
      };

    const suggestedService =
      record.suggestedServices?.[0]?.name || matchedStyle.relatedServices?.[0];

    onBookWithHairStyle(matchedStyle, suggestedService);
  };

  const handleSave = async () => {
    setStatusMessage(null);
    setSaving(true);

    try {
      const updatedUser = await updateProfileApi({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        birthDate,
        address,
      });
      onProfileUpdated(updatedUser);

      if (newPassword.trim()) {
        if (newPassword !== confirmPassword) {
          throw new Error('Mật khẩu mới và xác nhận mật khẩu không khớp');
        }
        if (newPassword.length < 6) {
          throw new Error('Mật khẩu mới phải từ 6 ký tự trở lên');
        }

        await changePasswordApi({
          currentPassword: 'Password123!',
          newPassword: newPassword.trim(),
        });
        setNewPassword('');
        setConfirmPassword('');
      }

      setStatusMessage({
        text: 'Cập nhật thông tin thành công!',
        isError: false,
      });
      toast.success(
        'Thông tin cá nhân đã được lưu thành công.',
        'Cập nhật thông tin',
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Cập nhật thất bại';
      setStatusMessage({
        text: msg,
        isError: true,
      });
      toast.error(msg, 'Lỗi');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    dialog.confirm({
      title: 'Đăng xuất tài khoản',
      message: 'Bạn có chắc chắn muốn đăng xuất khỏi ứng dụng Salon?',
      type: 'danger',
      confirmText: 'Đăng xuất',
      cancelText: 'Hủy',
      onConfirm: async () => {
        await logoutApi();
        onLogout();
        toast.info('Bạn đã đăng xuất thành công.');
      },
    });
  };

  const membershipDisplay = user.membershipLevel || 'Vàng';

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Top Header Bar */}
      <View style={styles.navBar}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onMenuPress}
          activeOpacity={0.7}
        >
          <View style={styles.hamburger}>
            <View style={styles.hamburgerLine} />
            <View style={[styles.hamburgerLine, { width: 14 }]} />
            <View style={styles.hamburgerLine} />
          </View>
        </TouchableOpacity>

        <Text style={styles.navTitle}>Thông tin cá nhân</Text>

        <TouchableOpacity
          style={styles.iconButton}
          activeOpacity={0.7}
          onPress={
            onNotificationPress ||
            (() => toast.info('Bạn không có thông báo mới.', 'Thông báo'))
          }
        >
          <AppIcon name="bell" size={18} color="#94A3B8" />
          {hasUnreadNotifications && <View style={styles.notificationBadge} />}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Section Header */}
        <View style={styles.titleSection}>
          <Text style={styles.mainTitle}>Thông tin cá nhân</Text>
          <Text style={styles.subtitle}>
            Quản lý hồ sơ, lịch sử thử tóc AI và bảo mật tài khoản
          </Text>
        </View>

        {statusMessage ? (
          <View
            style={[
              styles.statusBox,
              statusMessage.isError ? styles.statusError : styles.statusSuccess,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                statusMessage.isError
                  ? styles.statusTextError
                  : styles.statusTextSuccess,
              ]}
            >
              {statusMessage.text}
            </Text>
          </View>
        ) : null}

        {/* Card 1: Avatar & Member Status */}
        <View style={styles.avatarCard}>
          <View style={styles.avatarCircle}>
            <HairstyleAvatar type="layer_nu" size={90} />
          </View>

          <Text style={styles.profileName}>{fullName}</Text>
          <Text style={styles.memberLevelText}>
            Thành viên {membershipDisplay} • 12 lần đặt lịch
          </Text>

          <TouchableOpacity
            style={styles.changeAvatarBtn}
            onPress={() =>
              toast.info(
                'Tính năng tải ảnh đại diện từ thiết bị đang được cập nhật.',
                'Đổi ảnh đại diện',
              )
            }
            activeOpacity={0.7}
          >
            <Text style={styles.changeAvatarText}>Đổi ảnh đại diện</Text>
          </TouchableOpacity>
        </View>

        {/* Card 2: Kết quả thử kiểu tóc AI đã lưu (Module 3) */}
        <View style={styles.aiHistoryCard}>
          <View style={styles.aiHistoryHeaderRow}>
            <View>
              <Text style={styles.aiHistoryTitle}>
                ✨ Kết quả thử kiểu tóc AI
              </Text>
              <Text style={styles.aiHistorySubtitle}>
                Xem lại hoặc đặt lịch với kiểu tóc bạn đã thử
              </Text>
            </View>

            {tryOnHistory.length > 0 ? (
              <TouchableOpacity
                style={styles.openAllTryOnsBtn}
                onPress={() => {
                  setTryOnSearchQuery('');
                  setTryOnSortOrder('newest');
                  setIsAllTryOnsOpen(true);
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.openAllTryOnsText}>Xem thêm ›</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {loadingTryOns ? (
            <View style={styles.tryOnLoadingRow}>
              <ActivityIndicator size="small" color="#38BDF8" />
              <Text style={styles.tryOnEmptyText}>
                Đang tải kết quả thử kiểu tóc...
              </Text>
            </View>
          ) : tryOnHistory.length === 0 ? (
            <View style={styles.tryOnEmptyBox}>
              <Text style={styles.tryOnEmptyText}>
                Bạn chưa có kết quả thử kiểu tóc nào được lưu.
              </Text>
              {onOpenSavedTryOns ? (
                <TouchableOpacity
                  style={styles.tryNowSmallBtn}
                  onPress={onOpenSavedTryOns}
                  activeOpacity={0.85}
                >
                  <Text style={styles.tryNowSmallBtnText}>
                    ✨ Thử kiểu tóc bằng AI ngay
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
            <View style={styles.tryOnItemsList}>
              {tryOnHistory.slice(0, 3).map((item) => (
                <View key={item.id} style={styles.tryOnRecordRow}>
                  <View style={styles.tryOnRecordTop}>
                    <View style={styles.tryOnAvatarThumb}>
                      {item.resultImageUrl ? (
                        <Image
                          source={{ uri: item.resultImageUrl }}
                          style={styles.tryOnThumbImg}
                          resizeMode="cover"
                        />
                      ) : (
                        <HairstyleAvatar
                          type={item.avatarType || 'layer_nu'}
                          size={52}
                        />
                      )}
                    </View>

                    <View style={styles.tryOnRecordMeta}>
                      <Text style={styles.tryOnRecordName} numberOfLines={1}>
                        {item.hairStyleName}
                      </Text>
                      <Text style={styles.tryOnRecordStatus}>
                        Đã lưu kết quả AI
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.deleteTryOnBtn}
                      onPress={() => handleDeleteTryOnItem(item)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.deleteTryOnBtnText}>Xóa</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.tryOnActionRow}>
                    <TouchableOpacity
                      style={styles.viewResultBtn}
                      onPress={() => setViewingTryOn(item)}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.viewResultBtnText}>Xem kết quả</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.bookWithStyleBtn}
                      onPress={() => handleBookFromTryOnRecord(item)}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.bookWithStyleBtnText}>
                        Đặt lịch kiểu này
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Card 3: Information Form & Password Change */}
        <View style={styles.formCard}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Họ và tên</Text>
            <TextInput
              style={styles.input}
              value={fullName}
              onChangeText={setFullName}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Số điện thoại</Text>
            <TextInput
              style={styles.input}
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={[styles.input, styles.inputDisabled]}
              value={email}
              editable={false}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Ngày sinh</Text>
            <TextInput
              style={styles.input}
              value={birthDate}
              onChangeText={setBirthDate}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Địa chỉ</Text>
            <TextInput
              style={styles.input}
              value={address}
              onChangeText={setAddress}
            />
          </View>

          {/* Password Change Sub-section */}
          <View style={styles.passwordSection}>
            <Text style={styles.passwordTitle}>Đổi mật khẩu</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Mật khẩu mới</Text>
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor="#64748B"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Xác nhận</Text>
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor="#64748B"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
              />
            </View>
          </View>

          {/* Action Buttons Row */}
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.saveButton, saving && styles.buttonDisabled]}
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.8}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveButtonText}>Lưu thay đổi</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleLogout}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelButtonText}>Đăng xuất</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* Floating Booking Button */}
      <FloatingBookingButton onPress={onBookingPress} />

      {/* Màn hình riêng hiển thị toàn bộ kết quả thử kiểu tóc AI (có tìm kiếm & sắp xếp) */}
      <Modal
        visible={isAllTryOnsOpen}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setIsAllTryOnsOpen(false)}
      >
        <View style={styles.allTryOnsScreen}>
          <StatusBar barStyle="light-content" />

          {/* Top Navigation Bar */}
          <View style={styles.allTryOnsHeader}>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => setIsAllTryOnsOpen(false)}
              activeOpacity={0.75}
            >
              <AppIcon name="chevron-left" size={18} color="#E2E8F0" />
            </TouchableOpacity>

            <View style={styles.allTryOnsTitleWrap}>
              <Text style={styles.navTitle}>Kết quả thử kiểu tóc</Text>
              <Text style={styles.allTryOnsCountText}>
                {filteredAndSortedTryOns.length} kết quả
              </Text>
            </View>

            <View style={styles.headerRightSpacer} />
          </View>

          {/* Thanh tìm kiếm theo tên kiểu tóc */}
          <View style={styles.allTryOnsFilterSection}>
            <View style={styles.searchInputWrap}>
              <TextInput
                style={styles.searchInput}
                placeholder="Tìm theo tên kiểu tóc..."
                placeholderTextColor="#64748B"
                value={tryOnSearchQuery}
                onChangeText={setTryOnSearchQuery}
              />
              {tryOnSearchQuery.length > 0 ? (
                <TouchableOpacity
                  style={styles.searchClearBtn}
                  onPress={() => setTryOnSearchQuery('')}
                  activeOpacity={0.75}
                >
                  <AppIcon name="close" size={14} color="#94A3B8" />
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Nút sắp xếp Gần nhất / Lâu nhất */}
            <View style={styles.sortRow}>
              <Text style={styles.sortLabel}>Sắp xếp:</Text>
              <TouchableOpacity
                style={[
                  styles.sortPill,
                  tryOnSortOrder === 'newest' && styles.sortPillActive,
                ]}
                onPress={() => setTryOnSortOrder('newest')}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.sortPillText,
                    tryOnSortOrder === 'newest' && styles.sortPillTextActive,
                  ]}
                >
                  Gần nhất
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.sortPill,
                  tryOnSortOrder === 'oldest' && styles.sortPillActive,
                ]}
                onPress={() => setTryOnSortOrder('oldest')}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.sortPillText,
                    tryOnSortOrder === 'oldest' && styles.sortPillTextActive,
                  ]}
                >
                  Lâu nhất
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Danh sách toàn bộ kết quả */}
          <ScrollView
            contentContainerStyle={styles.allTryOnsListContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {filteredAndSortedTryOns.length === 0 ? (
              <View style={styles.allTryOnsEmptyBox}>
                <Text style={styles.tryOnEmptyText}>
                  {tryOnSearchQuery.trim()
                    ? `Không tìm thấy kết quả nào khớp "${tryOnSearchQuery.trim()}".`
                    : 'Bạn chưa có kết quả thử kiểu tóc nào được lưu.'}
                </Text>
              </View>
            ) : (
              filteredAndSortedTryOns.map((item) => (
                <View key={item.id} style={styles.tryOnRecordRow}>
                  <View style={styles.tryOnRecordTop}>
                    <View style={styles.tryOnAvatarThumb}>
                      {item.resultImageUrl ? (
                        <Image
                          source={{ uri: item.resultImageUrl }}
                          style={styles.tryOnThumbImg}
                          resizeMode="cover"
                        />
                      ) : (
                        <HairstyleAvatar
                          type={item.avatarType || 'layer_nu'}
                          size={52}
                        />
                      )}
                    </View>

                    <View style={styles.tryOnRecordMeta}>
                      <Text style={styles.tryOnRecordName} numberOfLines={1}>
                        {item.hairStyleName}
                      </Text>
                      <Text style={styles.tryOnRecordStatus}>
                        {formatTryOnDate(item.createdAt)}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.deleteTryOnBtn}
                      onPress={() => handleDeleteTryOnItem(item)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.deleteTryOnBtnText}>Xóa</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.tryOnActionRow}>
                    <TouchableOpacity
                      style={styles.viewResultBtn}
                      onPress={() => setViewingTryOn(item)}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.viewResultBtnText}>Xem kết quả</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.bookWithStyleBtn}
                      onPress={() => {
                        setIsAllTryOnsOpen(false);
                        handleBookFromTryOnRecord(item);
                      }}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.bookWithStyleBtnText}>
                        Đặt lịch kiểu này
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </ScrollView>

          {/* Overlay so sánh 2 ảnh Gốc & AI tạo khi bấm Xem kết quả từ màn hình Xem thêm */}
          {viewingTryOn ? (
            <View style={[styles.resultModalOverlay, StyleSheet.absoluteFill]}>
              <View style={styles.resultModalCard}>
                <View style={styles.resultModalHeader}>
                  <View style={styles.resultModalTitleWrap}>
                    <Text style={styles.resultModalTitle} numberOfLines={1}>
                      {viewingTryOn.hairStyleName || 'Kết quả thử kiểu tóc'}
                    </Text>
                    <Text style={styles.resultModalSubtitle}>
                      Chạm vào ảnh để phóng to toàn màn hình
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.resultModalCloseBtn}
                    onPress={() => setViewingTryOn(null)}
                    activeOpacity={0.75}
                  >
                    <AppIcon name="close" size={16} color="#CBD5E1" />
                  </TouchableOpacity>
                </View>

                <View style={styles.sideBySideRow}>
                  <View style={styles.compareCol}>
                    <View style={styles.compareLabelBadge}>
                      <Text style={styles.compareLabelText}>Ảnh gốc</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.compareImgFrame}
                      activeOpacity={0.85}
                      disabled={!viewingTryOn.originalImageUrl}
                      onPress={() =>
                        viewingTryOn.originalImageUrl &&
                        setZoomedImage({
                          uri: viewingTryOn.originalImageUrl,
                          label: 'Ảnh gốc',
                        })
                      }
                    >
                      {viewingTryOn.originalImageUrl ? (
                        <Image
                          source={{ uri: viewingTryOn.originalImageUrl }}
                          style={styles.compareImg}
                          resizeMode="cover"
                        />
                      ) : (
                        <Text style={styles.noImgText}>Chưa có hình ảnh</Text>
                      )}
                    </TouchableOpacity>
                  </View>

                  <View style={styles.compareCol}>
                    <View
                      style={[
                        styles.compareLabelBadge,
                        styles.compareLabelBadgeAi,
                      ]}
                    >
                      <Text
                        style={[
                          styles.compareLabelText,
                          styles.compareLabelTextAi,
                        ]}
                      >
                        Ảnh AI
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.compareImgFrame}
                      activeOpacity={0.85}
                      disabled={!viewingTryOn.resultImageUrl}
                      onPress={() =>
                        viewingTryOn.resultImageUrl &&
                        setZoomedImage({
                          uri: viewingTryOn.resultImageUrl,
                          label: `Ảnh AI · ${viewingTryOn.hairStyleName}`,
                        })
                      }
                    >
                      {viewingTryOn.resultImageUrl ? (
                        <Image
                          source={{ uri: viewingTryOn.resultImageUrl }}
                          style={styles.compareImg}
                          resizeMode="cover"
                        />
                      ) : (
                        <Text style={styles.noImgText}>Chưa có hình ảnh</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.resultModalActions}>
                  <TouchableOpacity
                    style={styles.resultModalSecondaryBtn}
                    onPress={() => setViewingTryOn(null)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.resultModalSecondaryText}>Đóng</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.resultModalPrimaryBtn}
                    onPress={() => {
                      const target = viewingTryOn;
                      setViewingTryOn(null);
                      setIsAllTryOnsOpen(false);
                      handleBookFromTryOnRecord(target);
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.resultModalPrimaryText}>
                      Đặt lịch kiểu này
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ) : null}

          {/* Full-screen phóng to ảnh (bên trong màn Xem thêm) */}
          {zoomedImage ? (
            <View style={[styles.zoomOverlay, StyleSheet.absoluteFill]}>
              <View style={styles.zoomTopBar}>
                <View style={styles.zoomLabelPill}>
                  <Text style={styles.zoomLabelText} numberOfLines={1}>
                    {zoomedImage.label}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.zoomCloseBtn}
                  onPress={() => setZoomedImage(null)}
                  activeOpacity={0.8}
                >
                  <AppIcon name="close" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={styles.zoomImageArea}
                activeOpacity={1}
                onPress={() => setZoomedImage(null)}
              >
                <Image
                  source={{ uri: zoomedImage.uri }}
                  style={styles.zoomFullImage}
                  resizeMode="contain"
                />
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </Modal>

      {/* Modal xem so sánh 2 ảnh Gốc & AI tạo đặt cạnh nhau (từ màn Tài khoản) */}
      <Modal
        visible={!isAllTryOnsOpen && viewingTryOn !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (zoomedImage) {
            setZoomedImage(null);
          } else {
            setViewingTryOn(null);
          }
        }}
      >
        <View style={styles.resultModalOverlay}>
          <View style={styles.resultModalCard}>
            <View style={styles.resultModalHeader}>
              <View style={styles.resultModalTitleWrap}>
                <Text style={styles.resultModalTitle} numberOfLines={1}>
                  {viewingTryOn?.hairStyleName || 'Kết quả thử kiểu tóc'}
                </Text>
                <Text style={styles.resultModalSubtitle}>
                  Chạm vào ảnh để phóng to toàn màn hình
                </Text>
              </View>
              <TouchableOpacity
                style={styles.resultModalCloseBtn}
                onPress={() => setViewingTryOn(null)}
                activeOpacity={0.75}
              >
                <AppIcon name="close" size={16} color="#CBD5E1" />
              </TouchableOpacity>
            </View>

            {viewingTryOn ? (
              <View style={styles.sideBySideRow}>
                {/* Cột trái: Ảnh gốc */}
                <View style={styles.compareCol}>
                  <View style={styles.compareLabelBadge}>
                    <Text style={styles.compareLabelText}>Ảnh gốc</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.compareImgFrame}
                    activeOpacity={0.85}
                    disabled={!viewingTryOn.originalImageUrl}
                    onPress={() =>
                      viewingTryOn.originalImageUrl &&
                      setZoomedImage({
                        uri: viewingTryOn.originalImageUrl,
                        label: 'Ảnh gốc',
                      })
                    }
                  >
                    {viewingTryOn.originalImageUrl ? (
                      <Image
                        source={{ uri: viewingTryOn.originalImageUrl }}
                        style={styles.compareImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <Text style={styles.noImgText}>Chưa có hình ảnh</Text>
                    )}
                  </TouchableOpacity>
                </View>

                {/* Cột phải: Ảnh AI tạo */}
                <View style={styles.compareCol}>
                  <View
                    style={[
                      styles.compareLabelBadge,
                      styles.compareLabelBadgeAi,
                    ]}
                  >
                    <Text
                      style={[
                        styles.compareLabelText,
                        styles.compareLabelTextAi,
                      ]}
                    >
                      Ảnh AI
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.compareImgFrame}
                    activeOpacity={0.85}
                    disabled={!viewingTryOn.resultImageUrl}
                    onPress={() =>
                      viewingTryOn.resultImageUrl &&
                      setZoomedImage({
                        uri: viewingTryOn.resultImageUrl,
                        label: `Ảnh AI · ${viewingTryOn.hairStyleName}`,
                      })
                    }
                  >
                    {viewingTryOn.resultImageUrl ? (
                      <Image
                        source={{ uri: viewingTryOn.resultImageUrl }}
                        style={styles.compareImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <Text style={styles.noImgText}>Chưa có hình ảnh</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            <View style={styles.resultModalActions}>
              <TouchableOpacity
                style={styles.resultModalSecondaryBtn}
                onPress={() => setViewingTryOn(null)}
                activeOpacity={0.8}
              >
                <Text style={styles.resultModalSecondaryText}>Đóng</Text>
              </TouchableOpacity>

              {viewingTryOn ? (
                <TouchableOpacity
                  style={styles.resultModalPrimaryBtn}
                  onPress={() => {
                    const target = viewingTryOn;
                    setViewingTryOn(null);
                    handleBookFromTryOnRecord(target);
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.resultModalPrimaryText}>
                    Đặt lịch kiểu này
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {/* Full-screen phóng to ảnh (bên trong modal Tài khoản) */}
          {zoomedImage ? (
            <View style={[styles.zoomOverlay, StyleSheet.absoluteFill]}>
              <View style={styles.zoomTopBar}>
                <View style={styles.zoomLabelPill}>
                  <Text style={styles.zoomLabelText} numberOfLines={1}>
                    {zoomedImage.label}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.zoomCloseBtn}
                  onPress={() => setZoomedImage(null)}
                  activeOpacity={0.8}
                >
                  <AppIcon name="close" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={styles.zoomImageArea}
                activeOpacity={1}
                onPress={() => setZoomedImage(null)}
              >
                <Image
                  source={{ uri: zoomedImage.uri }}
                  style={styles.zoomFullImage}
                  resizeMode="contain"
                />
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050B17',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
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
  hamburger: {
    width: 18,
    height: 14,
    justifyContent: 'space-between',
  },
  hamburgerLine: {
    width: 18,
    height: 2.2,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
  },
  navTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  notificationBadge: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#38BDF8',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  titleSection: {
    marginBottom: 14,
  },
  mainTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  subtitle: {
    fontSize: 13,
    color: '#8E9CAE',
    marginTop: 4,
  },
  statusBox: {
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
  },
  statusSuccess: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: '#10B981',
  },
  statusError: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  statusText: {
    fontSize: 13,
    textAlign: 'center',
  },
  statusTextSuccess: {
    color: '#6EE7B7',
  },
  statusTextError: {
    color: '#FCA5A5',
  },
  avatarCard: {
    backgroundColor: '#101C31',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#1C2E4C',
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#1B2F50',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#2563EB',
  },
  profileName: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  memberLevelText: {
    fontSize: 13,
    color: '#8E9CAE',
    marginBottom: 14,
  },
  changeAvatarBtn: {
    borderWidth: 1.2,
    borderColor: '#2563EB',
    borderRadius: 20,
    paddingVertical: 9,
    paddingHorizontal: 22,
    backgroundColor: 'rgba(37, 99, 235, 0.1)',
  },
  changeAvatarText: {
    color: '#60A5FA',
    fontSize: 13,
    fontWeight: '700',
  },
  aiHistoryCard: {
    backgroundColor: '#101C31',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#1C2E4C',
    padding: 18,
    marginBottom: 16,
  },
  aiHistoryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  aiHistoryTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  aiHistorySubtitle: {
    color: '#8E9CAE',
    fontSize: 12,
    marginTop: 2,
  },
  openAllTryOnsBtn: {
    backgroundColor: '#162847',
    borderWidth: 1,
    borderColor: '#254473',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  openAllTryOnsText: {
    color: '#60A5FA',
    fontSize: 12,
    fontWeight: '700',
  },
  tryOnLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  tryOnEmptyBox: {
    backgroundColor: '#0A1325',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 10,
  },
  tryOnEmptyText: {
    color: '#8E9CAE',
    fontSize: 12.5,
    textAlign: 'center',
  },
  tryNowSmallBtn: {
    backgroundColor: '#3B82F6',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  tryNowSmallBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  tryOnItemsList: {
    gap: 10,
  },
  tryOnRecordRow: {
    backgroundColor: '#0A1325',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1B2E4F',
    padding: 12,
  },
  tryOnAvatarThumb: {
    width: 54,
    height: 54,
    borderRadius: 12,
    backgroundColor: '#162847',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tryOnRecordMeta: {
    flex: 1,
  },
  tryOnRecordName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  tryOnRecordStatus: {
    color: '#38BDF8',
    fontSize: 11.5,
    fontWeight: '600',
  },
  tryOnRecordButtons: {
    alignItems: 'flex-end',
    gap: 6,
  },
  bookWithStyleBtn: {
    flex: 1,
    backgroundColor: '#3B82F6',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookWithStyleBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  deleteTryOnBtn: {
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  deleteTryOnBtnText: {
    color: '#FCA5A5',
    fontSize: 11,
    fontWeight: '700',
  },
  tryOnRecordTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  tryOnThumbImg: {
    width: 52,
    height: 52,
    borderRadius: 10,
  },
  tryOnActionRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    marginTop: 10,
  },
  viewResultBtn: {
    flex: 1,
    backgroundColor: '#132645',
    borderWidth: 1,
    borderColor: '#38BDF8',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewResultBtnText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
  resultModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 11, 23, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  resultModalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#101C31',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#1E3459',
    padding: 16,
  },
  resultModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 10,
  },
  resultModalTitleWrap: {
    flex: 1,
  },
  resultModalTitle: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '800',
  },
  resultModalSubtitle: {
    color: '#8E9CAE',
    fontSize: 12,
    marginTop: 2,
  },
  resultModalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#182A4A',
    borderWidth: 1,
    borderColor: '#253D66',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideBySideRow: {
    flexDirection: 'row',
    gap: 10,
  },
  compareCol: {
    flex: 1,
    alignItems: 'center',
  },
  compareLabelBadge: {
    backgroundColor: '#162542',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#233A63',
  },
  compareLabelBadgeAi: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    borderColor: '#3B82F6',
  },
  compareLabelText: {
    color: '#CBD5E1',
    fontSize: 11.5,
    fontWeight: '700',
  },
  compareLabelTextAi: {
    color: '#60A5FA',
  },
  compareImgFrame: {
    width: '100%',
    aspectRatio: 0.85,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#0A1325',
    borderWidth: 1,
    borderColor: '#1E3254',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compareImg: {
    width: '100%',
    height: '100%',
  },
  noImgText: {
    color: '#8E9CAE',
    fontSize: 12,
    fontWeight: '600',
  },
  resultModalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  resultModalSecondaryBtn: {
    flex: 0.8,
    backgroundColor: '#0E192D',
    borderWidth: 1,
    borderColor: '#253C63',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultModalSecondaryText: {
    color: '#CBD5E1',
    fontSize: 13.5,
    fontWeight: '700',
  },
  resultModalPrimaryBtn: {
    flex: 1.4,
    backgroundColor: '#3B82F6',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultModalPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  allTryOnsScreen: {
    flex: 1,
    backgroundColor: '#050B17',
    paddingTop:
      Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 8 : 50,
  },
  allTryOnsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  allTryOnsTitleWrap: {
    alignItems: 'center',
  },
  allTryOnsCountText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  headerRightSpacer: {
    width: 42,
  },
  allTryOnsFilterSection: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 10,
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#101C31',
    borderWidth: 1,
    borderColor: '#1E3254',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 44,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    paddingVertical: 0,
  },
  searchClearBtn: {
    padding: 6,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sortLabel: {
    color: '#8E9CAE',
    fontSize: 12.5,
    fontWeight: '600',
  },
  sortPill: {
    backgroundColor: '#0E192D',
    borderWidth: 1,
    borderColor: '#1D2F4E',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  sortPillActive: {
    backgroundColor: '#2563EB',
    borderColor: '#3B82F6',
  },
  sortPillText: {
    color: '#94A3B8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  sortPillTextActive: {
    color: '#FFFFFF',
  },
  allTryOnsListContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 12,
  },
  allTryOnsEmptyBox: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
  },
  zoomOverlay: {
    backgroundColor: 'rgba(2, 6, 15, 0.96)',
    zIndex: 999,
    paddingTop:
      Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 10 : 52,
    paddingBottom: 28,
    paddingHorizontal: 16,
  },
  zoomTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 10,
  },
  zoomLabelPill: {
    flexShrink: 1,
    backgroundColor: 'rgba(16, 28, 49, 0.9)',
    borderWidth: 1,
    borderColor: '#253D66',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  zoomLabelText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  zoomCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomImageArea: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomFullImage: {
    width: '100%',
    height: '100%',
  },
  formCard: {
    backgroundColor: '#101C31',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#1C2E4C',
    padding: 20,
  },
  inputGroup: {
    marginBottom: 13,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#0A1325',
    borderWidth: 1,
    borderColor: '#1C2E4C',
    borderRadius: 14,
    height: 46,
    paddingHorizontal: 14,
    color: '#FFFFFF',
    fontSize: 14,
  },
  inputDisabled: {
    opacity: 0.7,
    backgroundColor: '#0D1628',
  },
  passwordSection: {
    marginTop: 8,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#1A2944',
  },
  passwordTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
  saveButton: {
    flex: 1.4,
    backgroundColor: '#3B82F6',
    borderRadius: 16,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  cancelButton: {
    flex: 1,
    borderWidth: 1.2,
    borderColor: '#EF4444',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 16,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '700',
  },
  bottomSpacer: {
    height: 90,
  },
});
