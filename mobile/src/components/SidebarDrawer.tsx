import React, { useEffect, useRef, useState } from 'react';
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
  Animated,
  Easing,
  Dimensions,
  PanResponder,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthUser } from '../types/auth';
import { AppIcon, IconName } from './AppIcon';

export type SidebarNavTarget =
  | 'home'
  | 'services'
  | 'hairstyles'
  | 'staffs'
  | 'booking'
  | 'profile'
  | 'my_appointments'
  | 'reviews'
  | 'ai_chat'
  | 'staff_appointments'
  | 'staff_dashboard'
  | 'admin_dashboard'
  | 'admin_appointments'
  | 'admin_schedules'
  | 'admin_invoices'
  | 'admin_customers'
  | 'admin_staffs'
  | 'admin_hairstyles'
  | 'admin_services'
  | 'admin_skills'
  | 'admin_reviews';

interface SidebarDrawerProps {
  visible: boolean;
  activeItem?: SidebarNavTarget;
  user?: AuthUser | null;
  onClose: () => void;
  onNavigate: (target: SidebarNavTarget) => void;
  onLogout?: () => void;
  onSwitchRole?: () => void;
  onSwitchToAdmin?: () => void;
}

interface SidebarMenuItemConfig {
  key: SidebarNavTarget;
  label: string;
  subLabel?: string;
  iconName?: IconName;
  iconText?: string;
  defaultIconColor: string;
}

const SIDEBAR_MENU_ITEMS: SidebarMenuItemConfig[] = [
  {
    key: 'home',
    label: 'Trang chủ',
    iconName: 'home',
    defaultIconColor: '#94A3B8',
  },
  {
    key: 'my_appointments',
    label: 'Lịch hẹn của tôi',
    subLabel: 'Xem chi tiết & quản lý lịch',
    iconName: 'calendar',
    defaultIconColor: '#94A3B8',
  },
  {
    key: 'booking',
    label: 'Đặt lịch cắt tóc',
    iconName: 'scissors',
    defaultIconColor: '#94A3B8',
  },
  {
    key: 'services',
    label: 'Bảng giá & Dịch vụ',
    iconName: 'pricetag',
    defaultIconColor: '#38BDF8',
  },
  {
    key: 'hairstyles',
    label: 'Kiểu tóc xu hướng',
    iconName: 'hair',
    defaultIconColor: '#FBBF24',
  },
  {
    key: 'staffs',
    label: 'Đội ngũ nhân viên',
    subLabel: 'Hồ sơ & kiểu tóc chuyên môn',
    iconName: 'users',
    defaultIconColor: '#60A5FA',
  },
  {
    key: 'ai_chat',
    label: 'Trợ lý AI Stylist',
    subLabel: 'Chat tư vấn kiểu tóc & dịch vụ',
    iconName: 'sparkle',
    defaultIconColor: '#A78BFA',
  },
  {
    key: 'reviews',
    label: 'Đánh giá dịch vụ',
    subLabel: 'Chia sẻ trải nghiệm sau khi làm',
    iconText: '★',
    defaultIconColor: '#F59E0B',
  },
  {
    key: 'profile',
    label: 'Thông tin cá nhân',
    iconName: 'user',
    defaultIconColor: '#94A3B8',
  },
];

const SCREEN_WIDTH = Dimensions.get('window').width;
const DRAWER_WIDTH = Math.min(Math.round(SCREEN_WIDTH * 0.78), 320);

export const SidebarDrawer: React.FC<SidebarDrawerProps> = ({
  visible,
  activeItem = 'home',
  user,
  onClose,
  onNavigate,
  onLogout,
  onSwitchRole,
  onSwitchToAdmin,
}) => {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 8 : 16,
  );

  const [modalVisible, setModalVisible] = useState<boolean>(visible);
  const modalVisibleRef = useRef<boolean>(visible);
  const translateX = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const isAnimatingClose = useRef(false);

  const setModalOpen = useRef((open: boolean) => {
    modalVisibleRef.current = open;
    setModalVisible(open);
  }).current;

  const animateOpen = useRef(() => {
    isAnimatingClose.current = false;
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }).current;

  const animateClose = useRef((afterClose?: () => void) => {
    if (isAnimatingClose.current) return;
    isAnimatingClose.current = true;
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: -DRAWER_WIDTH,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => {
      isAnimatingClose.current = false;
      setModalOpen(false);
      if (afterClose) {
        setTimeout(afterClose, 30);
      }
    });
  }).current;

  useEffect(() => {
    if (visible) {
      setModalOpen(true);
      translateX.setValue(-DRAWER_WIDTH);
      backdropOpacity.setValue(0);
      requestAnimationFrame(() => {
        animateOpen();
      });
    } else if (modalVisibleRef.current) {
      animateClose();
    }
  }, [visible, animateOpen, animateClose, setModalOpen, translateX, backdropOpacity]);

  // Hỗ trợ vuốt sang trái để đóng sidebar mượt mà
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) =>
        gestureState.dx < -10 &&
        Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.5,
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dx < 0) {
          const clampedX = Math.max(-DRAWER_WIDTH, gestureState.dx);
          translateX.setValue(clampedX);
          backdropOpacity.setValue(1 + clampedX / DRAWER_WIDTH);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (
          gestureState.dx < -DRAWER_WIDTH * 0.3 ||
          gestureState.vx < -0.5
        ) {
          animateClose(onClose);
        } else {
          Animated.parallel([
            Animated.spring(translateX, {
              toValue: 0,
              useNativeDriver: true,
              bounciness: 0,
              speed: 18,
            }),
            Animated.timing(backdropOpacity, {
              toValue: 1,
              duration: 180,
              useNativeDriver: true,
            }),
          ]).start();
        }
      },
    }),
  ).current;

  const handleRequestClose = () => {
    animateClose(onClose);
  };

  const handleNavigate = (target: SidebarNavTarget) => {
    animateClose(() => onNavigate(target));
  };

  if (!modalVisible) {
    return null;
  }

  return (
    <Modal
      visible={modalVisible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleRequestClose}
    >
      <View style={styles.overlay}>
        {/* Backdrop fade mượt mà, chạm để đóng */}
        <TouchableWithoutFeedback onPress={handleRequestClose}>
          <Animated.View
            style={[styles.backdrop, { opacity: backdropOpacity }]}
          />
        </TouchableWithoutFeedback>

        {/* Drawer trượt ngang từ trái sang phải */}
        <Animated.View
          style={[styles.drawerContainer, { transform: [{ translateX }] }]}
          {...panResponder.panHandlers}
        >
          {/* User Header */}
          <View style={[styles.header, { paddingTop: topPadding + 12 }]}>
            <View style={styles.avatarBox}>
              {user?.fullName ? (
                <Text style={styles.avatarText}>
                  {user.fullName
                    .split(' ')
                    .map((w) => w[0])
                    .slice(-2)
                    .join('')
                    .toUpperCase()}
                </Text>
              ) : (
                <AppIcon name="user" size={24} color="#38BDF8" />
              )}
            </View>
            <View style={styles.userInfo}>
              <Text style={styles.userName}>
                {user?.fullName || 'Chưa đăng nhập'}
              </Text>
              <Text style={styles.userPhone}>
                {user?.phoneNumber || 'Đăng nhập để đặt lịch'}
              </Text>
              {/* <View style={styles.badgeWrapper}>
                <Text style={styles.badgeText}>
                  {user?.role === 'STAFF'
                    ? `STYLIST · ${user.roleTitle || 'Nhân viên'}`
                    : user?.membershipLevel
                    ? `Khách hàng · VIP ${user.membershipLevel}`
                    : 'Khách hàng thân thiết'}
                </Text>
              </View> */}
            </View>
          </View>

          {/* Quick Role Switcher Buttons (chỉ hiển thị khi đã đăng nhập) */}
          {user && onSwitchRole && (
            <TouchableOpacity
              style={[styles.drawerRoleSwitchBtn, { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }]}
              activeOpacity={0.8}
              onPress={() => {
                onClose();
                onSwitchRole();
              }}
            >
              <AppIcon name="refresh" size={14} color="#38BDF8" />
              <Text style={styles.drawerRoleSwitchText}>
                {user?.role === 'STAFF' || user?.role === 'ADMIN'
                  ? 'Chuyển sang Khách hàng'
                  : 'Chuyển sang Nhân viên (Stylist)'}
              </Text>
            </TouchableOpacity>
          )}
          {user && onSwitchToAdmin && user?.role !== 'ADMIN' && (
            <TouchableOpacity
              style={[
                styles.drawerRoleSwitchBtn,
                {
                  marginTop: 6,
                  borderColor: '#F59E0B60',
                  backgroundColor: '#F59E0B15',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                },
              ]}
              activeOpacity={0.8}
              onPress={() => {
                onClose();
                onSwitchToAdmin();
              }}
            >
              <AppIcon name="shield" size={15} color="#FBBF24" />
              <Text style={[styles.drawerRoleSwitchText, { color: '#FBBF24' }]}>
                Chuyển sang Quản trị viên (Admin)
              </Text>
            </TouchableOpacity>
          )}

          {/* Menu Items */}
          <ScrollView
            style={styles.menuScroll}
            showsVerticalScrollIndicator={false}
          >
            {(user?.role === 'ADMIN'
              ? ([
                  {
                    key: 'admin_dashboard',
                    label: 'Doanh thu & Thống kê',
                    subLabel: 'Báo cáo hiệu suất toàn salon',
                    iconName: 'chart',
                    defaultIconColor: '#38BDF8',
                  },
                  {
                    key: 'admin_appointments',
                    label: 'Quản lý lịch hẹn',
                    subLabel: 'Xác nhận, điều phối & trạng thái',
                    iconName: 'calendar',
                    defaultIconColor: '#60A5FA',
                  },
                  {
                    key: 'admin_schedules',
                    label: 'Lịch làm việc nhân viên',
                    subLabel: 'Ca làm, ngày nghỉ & giờ bận',
                    iconName: 'clock',
                    defaultIconColor: '#A78BFA',
                  },
                  {
                    key: 'admin_invoices',
                    label: 'Hóa đơn & Thanh toán',
                    subLabel: 'Thu ngân, in phiếu & hoàn tiền',
                    iconName: 'receipt',
                    defaultIconColor: '#10B981',
                  },
                  {
                    key: 'admin_customers',
                    label: 'Quản lý khách hàng',
                    subLabel: 'Hồ sơ, lịch sử & khóa tài khoản',
                    iconName: 'users',
                    defaultIconColor: '#F59E0B',
                  },
                  {
                    key: 'admin_staffs',
                    label: 'Quản lý nhân viên',
                    subLabel: 'Tài khoản, chuyên môn & chứng chỉ',
                    iconName: 'user',
                    defaultIconColor: '#38BDF8',
                  },
                  {
                    key: 'admin_hairstyles',
                    label: 'Quản lý kiểu tóc',
                    subLabel: 'Mẫu tóc, ảnh AI thử & dịch vụ',
                    iconName: 'sparkle',
                    defaultIconColor: '#EC4899',
                  },
                  {
                    key: 'admin_services',
                    label: 'Quản lý dịch vụ & giá',
                    subLabel: 'Danh mục, bảng giá & lịch sử giá',
                    iconName: 'scissors',
                    defaultIconColor: '#14B8A6',
                  },
                  {
                    key: 'admin_skills',
                    label: 'Kỹ năng nhân viên',
                    subLabel: 'Gán nhanh thợ theo kiểu & dịch vụ',
                    iconName: 'check',
                    defaultIconColor: '#A78BFA',
                  },
                  {
                    key: 'admin_reviews',
                    label: 'Quản lý đánh giá',
                    subLabel: 'Lọc sao, thống kê TB & ẩn vi phạm',
                    iconText: '★',
                    defaultIconColor: '#FBBF24',
                  },
                ] as SidebarMenuItemConfig[])
              : user?.role === 'STAFF'
              ? ([
                  {
                    key: 'staff_appointments',
                    label: 'Lịch hẹn nhân viên',
                    subLabel: 'Xem & xác nhận lịch của bạn',
                    iconName: 'calendar',
                    defaultIconColor: '#38BDF8',
                  },
                  {
                    key: 'staff_dashboard',
                    label: 'Hiệu suất & Đánh giá',
                    subLabel: 'Xem doanh thu & nhận xét khách',
                    iconText: '★',
                    defaultIconColor: '#F59E0B',
                  },
                  {
                    key: 'ai_chat',
                    label: 'Trợ lý AI Stylist',
                    subLabel: 'Chat tư vấn kiểu tóc & dịch vụ',
                    iconName: 'sparkle',
                    defaultIconColor: '#A78BFA',
                  },
                  {
                    key: 'home',
                    label: 'Xem app Khách hàng',
                    subLabel: 'Giao diện khách đặt lịch',
                    iconName: 'home',
                    defaultIconColor: '#94A3B8',
                  },
                  {
                    key: 'profile',
                    label: 'Thông tin cá nhân',
                    iconName: 'user',
                    defaultIconColor: '#94A3B8',
                  },
                ] as SidebarMenuItemConfig[])
              : SIDEBAR_MENU_ITEMS
            ).map((item) => {
              const isActive = activeItem === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  style={[styles.menuItem, isActive && styles.menuItemActive]}
                  onPress={() => handleNavigate(item.key)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.iconCircle,
                      isActive && styles.iconCircleActive,
                    ]}
                  >
                    {item.iconName ? (
                      <AppIcon
                        name={item.iconName}
                        size={18}
                        color={isActive ? '#38BDF8' : item.defaultIconColor}
                        focused={isActive}
                      />
                    ) : (
                      <Text
                        style={[
                          styles.menuIconText,
                          isActive && styles.menuIconTextActive,
                        ]}
                      >
                        {item.iconText}
                      </Text>
                    )}
                  </View>

                  {item.subLabel ? (
                    <View style={styles.itemLabelContainer}>
                      <Text
                        style={[
                          styles.itemLabel,
                          isActive && styles.itemLabelActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                      <Text
                        style={[
                          styles.itemSubLabel,
                          isActive && styles.itemSubLabelActive,
                        ]}
                      >
                        {item.subLabel}
                      </Text>
                    </View>
                  ) : (
                    <Text
                      style={[
                        styles.itemLabel,
                        isActive && styles.itemLabelActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  )}

                  <AppIcon
                    name="arrow-right"
                    size={12}
                    color={isActive ? '#38BDF8' : '#475569'}
                  />
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Footer: Logout or Login */}
          <View style={styles.footer}>
            {user ? (
              <TouchableOpacity
                style={styles.logoutBtn}
                onPress={() => {
                  setModalOpen(false);
                  onClose();
                  if (onLogout) {
                    setTimeout(() => onLogout(), 50);
                  }
                }}
                activeOpacity={0.7}
              >
                <View style={[styles.iconCircle, styles.iconCircleLogout]}>
                  <AppIcon name="logout" size={16} color="#EF4444" />
                </View>
                <Text style={styles.logoutText}>Đăng xuất</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.logoutBtn}
                onPress={() => handleNavigate('profile')}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.iconCircle,
                    { backgroundColor: 'rgba(56, 189, 248, 0.14)' },
                  ]}
                >
                  <AppIcon name="user" size={16} color="#38BDF8" />
                </View>
                <Text style={[styles.logoutText, { color: '#38BDF8' }]}>
                  Đăng nhập / Đăng ký
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>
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
    width: DRAWER_WIDTH,
    backgroundColor: '#0F1A2E',
    borderRightWidth: 1,
    borderRightColor: '#1E2F52',
    flexDirection: 'column',
    zIndex: 10,
    elevation: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 6, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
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
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  menuItemActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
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
  iconCircleActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.2)',
  },
  iconCircleLogout: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
  },
  menuIconText: {
    fontSize: 16,
    color: '#F59E0B',
  },
  menuIconTextActive: {
    color: '#38BDF8',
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
  itemLabelActive: {
    color: '#38BDF8',
    fontWeight: '800',
  },
  itemSubLabel: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
  },
  itemSubLabelActive: {
    color: '#7DD3FC',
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
  logoutText: {
    color: '#EF4444',
    fontSize: 14.5,
    fontWeight: '700',
  },
  drawerRoleSwitchBtn: {
    backgroundColor: '#112544',
    borderWidth: 1,
    borderColor: '#2563EB',
    borderRadius: 8,
    marginHorizontal: 16,
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  drawerRoleSwitchText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#60A5FA',
    textAlign: 'center',
  },
});
