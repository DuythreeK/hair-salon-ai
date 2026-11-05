import React, { useState } from 'react';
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
  Alert,
} from 'react-native';
import { HairstyleAvatar } from '../components/HairstyleAvatar';
import { FloatingBookingButton } from '../components/FloatingBookingButton';
import {
  updateProfileApi,
  changePasswordApi,
  logoutApi,
} from '../services/authApi';
import { AuthUser } from '../types/auth';
import { useToast } from '../components/Toast';
import { useDialog } from '../components/CustomDialog';

interface ProfileScreenProps {
  user: AuthUser;
  onProfileUpdated: (user: AuthUser) => void;
  onLogout: () => void;
  onBookingPress: () => void;
  onMenuPress?: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  user,
  onProfileUpdated,
  onLogout,
  onBookingPress,
  onMenuPress,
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

  const handleSave = async () => {
    setStatusMessage(null);
    setSaving(true);

    try {
      // 1. Cập nhật thông tin cá nhân
      const updatedUser = await updateProfileApi({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        birthDate,
        address,
      });
      onProfileUpdated(updatedUser);

      // 2. Nếu người dùng nhập mật khẩu mới, tiến hành đổi mật khẩu
      if (newPassword.trim()) {
        if (newPassword !== confirmPassword) {
          throw new Error('Mật khẩu mới và xác nhận mật khẩu không khớp');
        }
        if (newPassword.length < 6) {
          throw new Error('Mật khẩu mới phải từ 6 ký tự trở lên');
        }

        await changePasswordApi({
          currentPassword: 'Password123!', // Mặc định hoặc prompt
          newPassword: newPassword.trim(),
        });
        setNewPassword('');
        setConfirmPassword('');
      }

      setStatusMessage({
        text: 'Cập nhật thông tin thành công!',
        isError: false,
      });
      toast.success('Thông tin cá nhân đã được lưu thành công.', 'Cập nhật thông tin');
    } catch (err: any) {
      setStatusMessage({
        text: err.message || 'Cập nhật thất bại',
        isError: true,
      });
      toast.error(err.message || 'Cập nhật thất bại', 'Lỗi');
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
          onPress={() => toast.info('Bạn không có thông báo mới.', 'Thông báo')}
        >
          <Text style={styles.bellIcon}>🔔</Text>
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
            Quản lý hồ sơ và bảo mật tài khoản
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

        {/* Card 2: Information Form & Password Change */}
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

        <View style={{ height: 90 }} />
      </ScrollView>

      {/* Floating Booking Button */}
      <FloatingBookingButton onPress={onBookingPress} />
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
  bellIcon: {
    fontSize: 17,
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
});
