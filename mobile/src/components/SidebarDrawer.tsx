import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TouchableWithoutFeedback,
  ScrollView,
  Platform,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthUser } from '../types/auth';
import { AppIcon } from './AppIcon';

interface SidebarDrawerProps {
  visible: boolean;
  user?: AuthUser | null;
  onClose: () => void;
<<<<<<< HEAD
  onNavigate: (target: 'home' | 'services' | 'hairstyles' | 'booking' | 'profile' | 'my_appointments' | 'reviews') => void;
=======
  onNavigate: (target: 'home' | 'services' | 'hairstyles' | 'booking' | 'profile' | 'my_appointments') => void;
>>>>>>> origin/dev
  onLogout?: () => void;
}

export const SidebarDrawer: React.FC<SidebarDrawerProps> = ({
  visible,
  user,
  onClose,
  onNavigate,
  onLogout,
}) => {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 8 : 16,
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* Backdrop click to close */}
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.backdrop} />
        </TouchableWithoutFeedback>

        {/* Drawer Content */}
        <View style={styles.drawerContainer}>
          {/* User Header */}
          <View style={[styles.header, { paddingTop: topPadding + 12 }]}>
            <View style={styles.avatarBox}>
              <Text style={styles.avatarText}>
                {user?.fullName
                  ? user.fullName
                      .split(' ')
                      .map((w) => w[0])
                      .slice(-2)
                      .join('')
                      .toUpperCase()
                  : 'AD'}
              </Text>
            </View>
            <View style={styles.userInfo}>
              <Text style={styles.userName}>
                {user?.fullName || 'Nguyen Van An'}
              </Text>
              <Text style={styles.userPhone}>
                {user?.phoneNumber || '0912 345 678'}
              </Text>
              <View style={styles.badgeWrapper}>
                <Text style={styles.badgeText}>
                  {user?.membershipLevel
                    ? `VIP ${user.membershipLevel} Member`
                    : 'VIP Silver Member'}
                </Text>
              </View>
            </View>
          </View>

          {/* Menu Items */}
          <ScrollView style={styles.menuScroll} showsVerticalScrollIndicator={false}>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => onNavigate('home')}
              activeOpacity={0.7}
            >
              <View style={styles.iconCircle}>
                <AppIcon name="home" size={18} color="#94A3B8" />
              </View>
              <Text style={styles.itemLabel}>Trang chủ</Text>
              <AppIcon name="arrow-right" size={12} color="#475569" />
            </TouchableOpacity>

            {/* Mục nổi bật: Lịch hẹn của tôi */}
            <TouchableOpacity
              style={[styles.menuItem, styles.menuItemHighlight]}
              onPress={() => onNavigate('my_appointments')}
              activeOpacity={0.7}
            >
              <View style={[styles.iconCircle, styles.iconCircleHighlight]}>
                <AppIcon name="calendar" size={18} color="#38BDF8" />
              </View>
              <View style={styles.itemLabelContainer}>
                <Text style={[styles.itemLabel, styles.itemLabelHighlight]}>
                  Lịch hẹn của tôi
                </Text>
                <Text style={styles.itemSubLabel}>Xem chi tiết & quản lý lịch</Text>
              </View>
              <AppIcon name="arrow-right" size={12} color="#38BDF8" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => onNavigate('booking')}
              activeOpacity={0.7}
            >
              <View style={styles.iconCircle}>
                <AppIcon name="scissors" size={18} color="#94A3B8" />
              </View>
              <Text style={styles.itemLabel}>Đặt lịch cắt tóc</Text>
              <AppIcon name="arrow-right" size={12} color="#475569" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => onNavigate('services')}
              activeOpacity={0.7}
            >
              <View style={styles.iconCircle}>
                <AppIcon name="services" size={18} color="#94A3B8" />
              </View>
              <Text style={styles.itemLabel}>Bảng giá & Dịch vụ</Text>
              <AppIcon name="arrow-right" size={12} color="#475569" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => onNavigate('hairstyles')}
              activeOpacity={0.7}
            >
              <View style={styles.iconCircle}>
                <AppIcon name="sparkle" size={18} color="#FBBF24" />
              </View>
              <Text style={styles.itemLabel}>Kiểu tóc xu hướng AI</Text>
              <AppIcon name="arrow-right" size={12} color="#475569" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
<<<<<<< HEAD
              onPress={() => onNavigate('reviews')}
              activeOpacity={0.7}
            >
              <View style={[styles.iconCircle, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                <Text style={{ fontSize: 16, color: '#F59E0B' }}>★</Text>
              </View>
              <View style={styles.itemLabelContainer}>
                <Text style={styles.itemLabel}>Đánh giá dịch vụ</Text>
                <Text style={styles.itemSubLabel}>Chia sẻ trải nghiệm sau khi làm</Text>
              </View>
              <AppIcon name="arrow-right" size={12} color="#475569" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
=======
>>>>>>> origin/dev
              onPress={() => onNavigate('profile')}
              activeOpacity={0.7}
            >
              <View style={styles.iconCircle}>
                <AppIcon name="user" size={18} color="#94A3B8" />
              </View>
              <Text style={styles.itemLabel}>Thông tin cá nhân</Text>
              <AppIcon name="arrow-right" size={12} color="#475569" />
            </TouchableOpacity>
          </ScrollView>

          {/* Footer: Logout */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.logoutBtn}
              onPress={() => {
                onClose();
                if (onLogout) onLogout();
              }}
              activeOpacity={0.7}
            >
              <View style={[styles.iconCircle, { backgroundColor: 'rgba(239, 68, 68, 0.12)' }]}>
                <AppIcon name="logout" size={16} color="#EF4444" />
              </View>
              <Text style={styles.logoutText}>Đăng xuất</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  drawerContainer: {
    width: '78%',
    maxWidth: 320,
    backgroundColor: '#0F1A2E',
    borderRightWidth: 1,
    borderRightColor: '#1E2F52',
    flexDirection: 'column',
    zIndex: 10,
    elevation: 10,
  },
  header: {
    paddingTop: 54,
    paddingBottom: 22,
    paddingHorizontal: 18,
    backgroundColor: '#12223D',
    borderBottomWidth: 1,
    borderBottomColor: '#1E3259',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#60A5FA',
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 18,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 2,
  },
  userPhone: {
    color: '#8E9CAE',
    fontSize: 12.5,
    marginBottom: 4,
  },
  badgeWrapper: {
    alignSelf: 'flex-start',
    backgroundColor: '#1E3A8A',
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    color: '#93C5FD',
    fontSize: 10.5,
    fontWeight: '700',
  },
  menuScroll: {
    flex: 1,
    paddingVertical: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#13223D',
  },
  menuItemHighlight: {
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    borderLeftWidth: 3,
    borderLeftColor: '#38BDF8',
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  iconCircleHighlight: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
  },
  itemLabelContainer: {
    flex: 1,
  },
  itemLabel: {
    flex: 1,
    color: '#E2E8F0',
    fontSize: 14.5,
    fontWeight: '600',
  },
  itemLabelHighlight: {
    color: '#38BDF8',
    fontWeight: '800',
  },
  itemSubLabel: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
  },
  itemArrow: {
    color: '#475569',
    fontSize: 18,
    fontWeight: '700',
  },
  itemArrowHighlight: {
    color: '#38BDF8',
  },
  footer: {
    padding: 16,
    paddingBottom: 32,
    borderTopWidth: 1,
    borderTopColor: '#1A2942',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    gap: 12,
  },
  logoutIcon: {
    fontSize: 18,
  },
  logoutText: {
    color: '#EF4444',
    fontSize: 14.5,
    fontWeight: '700',
  },
});
