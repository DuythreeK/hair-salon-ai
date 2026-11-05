import React, {
  createContext,
  useContext,
  useState,
  useRef,
  useCallback,
  ReactNode,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from './AppIcon';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface ToastConfig {
  type?: ToastType;
  title?: string;
  message: string;
  duration?: number;
}

interface ToastContextType {
  showToast: (config: ToastConfig) => void;
  success: (message: string, title?: string) => void;
  info: (message: string, title?: string) => void;
  warning: (message: string, title?: string) => void;
  error: (message: string, title?: string) => void;
  hideToast: () => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 8 : 16,
  );

  const [toastConfig, setToastConfig] = useState<ToastConfig | null>(null);
  const [visible, setVisible] = useState<boolean>(false);

  const animY = useRef(new Animated.Value(-100)).current;
  const animOpacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    Animated.parallel([
      Animated.timing(animY, {
        toValue: -100,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(animOpacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setVisible(false);
      setToastConfig(null);
    });
  }, [animY, animOpacity]);

  const showToast = useCallback(
    ({ type = 'success', title, message, duration = 3200 }: ToastConfig) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setToastConfig({ type, title, message, duration });
      setVisible(true);

      animY.setValue(-80);
      animOpacity.setValue(0);

      Animated.parallel([
        Animated.spring(animY, {
          toValue: 0,
          friction: 8,
          tension: 65,
          useNativeDriver: true,
        }),
        Animated.timing(animOpacity, {
          toValue: 1,
          duration: 240,
          useNativeDriver: true,
        }),
      ]).start();

      timerRef.current = setTimeout(() => {
        hideToast();
      }, duration);
    },
    [animY, animOpacity, hideToast],
  );

  const success = (message: string, title = 'Thành công') =>
    showToast({ type: 'success', title, message });

  const info = (message: string, title = 'Thông báo') =>
    showToast({ type: 'info', title, message });

  const warning = (message: string, title = 'Chú ý') =>
    showToast({ type: 'warning', title, message });

  const error = (message: string, title = 'Đã có lỗi') =>
    showToast({ type: 'error', title, message });

  const getThemeColors = (type: ToastType = 'success') => {
    switch (type) {
      case 'success':
        return {
          border: 'rgba(16, 185, 129, 0.45)',
          badgeBg: 'rgba(16, 185, 129, 0.16)',
          primary: '#34D399',
          titleColor: '#A7F3D0',
          glow: 'rgba(16, 185, 129, 0.12)',
        };
      case 'info':
        return {
          border: 'rgba(56, 189, 248, 0.45)',
          badgeBg: 'rgba(56, 189, 248, 0.16)',
          primary: '#38BDF8',
          titleColor: '#BAE6FD',
          glow: 'rgba(56, 189, 248, 0.12)',
        };
      case 'warning':
        return {
          border: 'rgba(245, 158, 11, 0.45)',
          badgeBg: 'rgba(245, 158, 11, 0.16)',
          primary: '#FBBF24',
          titleColor: '#FDE68A',
          glow: 'rgba(245, 158, 11, 0.12)',
        };
      case 'error':
        return {
          border: 'rgba(239, 68, 68, 0.45)',
          badgeBg: 'rgba(239, 68, 68, 0.16)',
          primary: '#F87171',
          titleColor: '#FECACA',
          glow: 'rgba(239, 68, 68, 0.12)',
        };
    }
  };

  const renderIcon = (type: ToastType = 'success', color: string) => {
    switch (type) {
      case 'success':
        return <AppIcon name="scissors" size={18} color={color} />;
      case 'info':
        return <AppIcon name="sparkle" size={17} color={color} />;
      case 'warning':
        return <AppIcon name="calendar" size={17} color={color} />;
      case 'error':
        return <AppIcon name="logout" size={17} color={color} />;
    }
  };

  const currentTheme = getThemeColors(toastConfig?.type);

  return (
    <ToastContext.Provider
      value={{ showToast, success, info, warning, error, hideToast }}
    >
      {children}

      {visible && toastConfig && (
        <Animated.View
          style={[
            styles.toastContainer,
            {
              top: topInset + 6,
              opacity: animOpacity,
              transform: [{ translateY: animY }],
            },
          ]}
          pointerEvents="box-none"
        >
          <TouchableOpacity
            style={[
              styles.toastCard,
              {
                borderColor: currentTheme.border,
                backgroundColor: '#0D1A30',
              },
            ]}
            onPress={hideToast}
            activeOpacity={0.92}
          >
            {/* Left Accent Stripe */}
            <View
              style={[
                styles.accentStripe,
                { backgroundColor: currentTheme.primary },
              ]}
            />

            {/* Icon Bubble */}
            <View
              style={[
                styles.iconBubble,
                { backgroundColor: currentTheme.badgeBg },
              ]}
            >
              {renderIcon(toastConfig.type, currentTheme.primary)}
            </View>

            {/* Text Message */}
            <View style={styles.textContainer}>
              {toastConfig.title ? (
                <Text
                  style={[styles.toastTitle, { color: currentTheme.titleColor }]}
                  numberOfLines={1}
                >
                  {toastConfig.title}
                </Text>
              ) : null}
              <Text style={styles.toastMessage} numberOfLines={2}>
                {toastConfig.message}
              </Text>
            </View>

            {/* Dismiss Button */}
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={hideToast}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextType => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  toastContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 9999,
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  toastCard: {
    width: Math.min(width - 32, 420),
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1.2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 12,
    overflow: 'hidden',
  },
  accentStripe: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  iconBubble: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
    marginRight: 8,
  },
  toastTitle: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 2,
    letterSpacing: 0.2,
  },
  toastMessage: {
    fontSize: 12.5,
    color: '#E2E8F0',
    lineHeight: 17,
    fontWeight: '500',
  },
  closeBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '700',
  },
});
