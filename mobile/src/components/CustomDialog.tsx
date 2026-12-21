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
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { AppIcon } from './AppIcon';

export type DialogType = 'danger' | 'warning' | 'info' | 'success';

export interface DialogOptions {
  title: string;
  message: string;
  type?: DialogType;
  confirmText?: string;
  cancelText?: string;
  showCancel?: boolean;
  onConfirm?: () => void | Promise<void>;
  onCancel?: () => void;
  dismissable?: boolean;
}

interface DialogContextType {
  showDialog: (options: DialogOptions) => void;
  confirm: (options: Omit<DialogOptions, 'showCancel'>) => void;
  alert: (
    title: string,
    message: string,
    type?: DialogType,
    onConfirm?: () => void,
  ) => void;
  hideDialog: () => void;
}

const DialogContext = createContext<DialogContextType | undefined>(undefined);

export const DialogProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [dialogState, setDialogState] = useState<DialogOptions | null>(null);
  const [visible, setVisible] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);

  const animScale = useRef(new Animated.Value(0.85)).current;
  const animOpacity = useRef(new Animated.Value(0)).current;

  const showDialog = useCallback((options: DialogOptions) => {
    setDialogState(options);
    setVisible(true);
    setLoading(false);

    animScale.setValue(0.85);
    animOpacity.setValue(0);

    Animated.parallel([
      Animated.spring(animScale, {
        toValue: 1,
        friction: 7,
        tension: 65,
        useNativeDriver: true,
      }),
      Animated.timing(animOpacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [animScale, animOpacity]);

  const hideDialog = useCallback(() => {
    Animated.parallel([
      Animated.timing(animScale, {
        toValue: 0.9,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(animOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setVisible(false);
      setDialogState(null);
      setLoading(false);
    });
  }, [animScale, animOpacity]);

  const confirm = useCallback(
    (options: Omit<DialogOptions, 'showCancel'>) => {
      showDialog({
        ...options,
        showCancel: true,
        confirmText: options.confirmText || 'Xác nhận',
        cancelText: options.cancelText || 'Không',
      });
    },
    [showDialog],
  );

  const alert = useCallback(
    (
      title: string,
      message: string,
      type: DialogType = 'info',
      onConfirm?: () => void,
    ) => {
      showDialog({
        title,
        message,
        type,
        showCancel: false,
        confirmText: 'Đóng',
        onConfirm,
        dismissable: true,
      });
    },
    [showDialog],
  );

  const handleConfirm = async () => {
    if (!dialogState) return;
    if (dialogState.onConfirm) {
      try {
        setLoading(true);
        await dialogState.onConfirm();
      } catch (err) {
        console.error('Dialog confirm error:', err);
      } finally {
        setLoading(false);
      }
    }
    hideDialog();
  };

  const handleCancel = () => {
    if (dialogState?.onCancel) {
      dialogState.onCancel();
    }
    hideDialog();
  };

  const type = dialogState?.type || 'info';

  const getTheme = () => {
    switch (type) {
      case 'danger':
        return {
          iconName: 'trash' as const,
          iconColor: '#EF4444',
          badgeBg: 'rgba(239, 68, 68, 0.12)',
          badgeBorder: 'rgba(239, 68, 68, 0.28)',
          confirmBg: '#EF4444',
          confirmText: '#FFFFFF',
        };
      case 'warning':
        return {
          iconName: 'alert' as const,
          iconColor: '#F59E0B',
          badgeBg: 'rgba(245, 158, 11, 0.12)',
          badgeBorder: 'rgba(245, 158, 11, 0.28)',
          confirmBg: '#F59E0B',
          confirmText: '#0B132B',
        };
      case 'success':
        return {
          iconName: 'check' as const,
          iconColor: '#10B981',
          badgeBg: 'rgba(16, 185, 129, 0.12)',
          badgeBorder: 'rgba(16, 185, 129, 0.28)',
          confirmBg: '#10B981',
          confirmText: '#FFFFFF',
        };
      case 'info':
      default:
        return {
          iconName: 'sparkle' as const,
          iconColor: '#38BDF8',
          badgeBg: 'rgba(56, 189, 248, 0.12)',
          badgeBorder: 'rgba(56, 189, 248, 0.28)',
          confirmBg: '#2563EB',
          confirmText: '#FFFFFF',
        };
    }
  };

  const theme = getTheme();

  return (
    <DialogContext.Provider
      value={{
        showDialog,
        confirm,
        alert,
        hideDialog,
      }}
    >
      {children}

      {visible && dialogState ? (
        <Modal
          visible={true}
          transparent={true}
          animationType="none"
          statusBarTranslucent={true}
          onRequestClose={() => {
            if (dialogState?.dismissable) {
              handleCancel();
            }
          }}
        >
        <TouchableWithoutFeedback
          onPress={() => {
            if (dialogState?.dismissable) {
              handleCancel();
            }
          }}
        >
          <View style={styles.backdrop}>
            <Animated.View
              style={[
                styles.backdropLayer,
                { opacity: animOpacity },
              ]}
            />
            <TouchableWithoutFeedback>
              <Animated.View
                style={[
                  styles.dialogCard,
                  {
                    opacity: animOpacity,
                    transform: [{ scale: animScale }],
                  },
                ]}
              >
                {/* Icon header */}
                <View
                  style={[
                    styles.iconCircle,
                    {
                      backgroundColor: theme.badgeBg,
                      borderColor: theme.badgeBorder,
                    },
                  ]}
                >
                  <AppIcon
                    name={theme.iconName}
                    size={26}
                    color={theme.iconColor}
                  />
                </View>

                {/* Title */}
                <Text style={styles.title}>{dialogState?.title}</Text>

                {/* Message */}
                <Text style={styles.message}>{dialogState?.message}</Text>

                {/* Action buttons */}
                <View style={styles.buttonRow}>
                  {dialogState?.showCancel ? (
                    <TouchableOpacity
                      style={styles.cancelButton}
                      activeOpacity={0.7}
                      onPress={handleCancel}
                      disabled={loading}
                    >
                      <Text style={styles.cancelText}>
                        {dialogState.cancelText || 'Không'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  <TouchableOpacity
                    style={[
                      styles.confirmButton,
                      { backgroundColor: theme.confirmBg },
                      !dialogState?.showCancel && styles.confirmButtonFull,
                    ]}
                    activeOpacity={0.75}
                    onPress={handleConfirm}
                    disabled={loading}
                  >
                    <Text
                      style={[
                        styles.confirmText,
                        { color: theme.confirmText },
                      ]}
                    >
                      {loading
                        ? 'Đang xử lý...'
                        : dialogState?.confirmText || 'Đồng ý'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </Animated.View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
      ) : null}
    </DialogContext.Provider>
  );
};

export const useDialog = (): DialogContextType => {
  const context = useContext(DialogContext);
  if (!context) {
    throw new Error('useDialog must be used within a DialogProvider');
  }
  return context;
};

export const useCustomDialog = useDialog;

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  backdropLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
  },
  dialogCard: {
    width: Math.min(width - 48, 380),
    backgroundColor: '#0C182B',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#1E3558',
    paddingTop: 24,
    paddingBottom: 20,
    paddingHorizontal: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 25,
  },
  iconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F8FAFC',
    textAlign: 'center',
    marginBottom: 10,
    letterSpacing: -0.2,
  },
  message: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 22,
    paddingHorizontal: 4,
  },
  buttonRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#12223D',
    borderWidth: 1,
    borderColor: '#1D3558',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#94A3B8',
  },
  confirmButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
  confirmButtonFull: {
    flex: 1,
    width: '100%',
  },
  confirmText: {
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});

