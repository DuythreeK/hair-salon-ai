import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
  Platform,
} from 'react-native';
import { AppointmentRecord, AppointmentStatusType } from '../types/booking';
import { API_BASE_URL } from '../services/api';
import { AppIcon } from './AppIcon';

interface CustomerAppointmentDetailModalProps {
  visible: boolean;
  appointment: AppointmentRecord | null;
  onClose: () => void;
}

function resolveMediaUri(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const base = API_BASE_URL.replace(/\/+$/, '');
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${path}`;
}

function formatDateDisplay(isoDate?: string): string {
  if (!isoDate) return '';
  const parts = String(isoDate).slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatCurrency(value: number): string {
  return `${Number(value || 0).toLocaleString('vi-VN')}đ`;
}

function getStatusBadge(status: AppointmentStatusType) {
  switch (status) {
    case 'CONFIRMED':
      return {
        label: 'Đã xác nhận',
        bg: 'rgba(16, 185, 129, 0.14)',
        border: 'rgba(16, 185, 129, 0.4)',
        text: '#34D399',
      };
    case 'COMPLETED':
      return {
        label: 'Hoàn thành',
        bg: 'rgba(59, 130, 246, 0.16)',
        border: 'rgba(59, 130, 246, 0.45)',
        text: '#60A5FA',
      };
    case 'CANCELLED':
      return {
        label: 'Đã hủy',
        bg: 'rgba(239, 68, 68, 0.14)',
        border: 'rgba(239, 68, 68, 0.4)',
        text: '#F87171',
      };
    case 'NO_SHOW':
      return {
        label: 'Không đến',
        bg: 'rgba(148, 163, 184, 0.16)',
        border: 'rgba(148, 163, 184, 0.4)',
        text: '#CBD5E1',
      };
    default:
      return {
        label: 'Chờ xác nhận',
        bg: 'rgba(245, 158, 11, 0.14)',
        border: 'rgba(245, 158, 11, 0.4)',
        text: '#FBBF24',
      };
  }
}

export const CustomerAppointmentDetailModal: React.FC<
  CustomerAppointmentDetailModalProps
> = ({ visible, appointment, onClose }) => {
  const [zoomed, setZoomed] = useState(false);

  if (!visible || !appointment) {
    return null;
  }

  const badge = getStatusBadge(appointment.status);
  const aiImageUri = resolveMediaUri(appointment.aiTryOnResultImageUrl);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (zoomed) {
          setZoomed(false);
        } else {
          onClose();
        }
      }}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <View style={styles.titleRow}>
                <Text style={styles.title}>Chi tiết lịch hẹn</Text>
                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: badge.bg, borderColor: badge.border },
                  ]}
                >
                  <Text style={[styles.statusText, { color: badge.text }]}>
                    {badge.label}
                  </Text>
                </View>
              </View>
              <Text style={styles.codeText}>
                {appointment.bookingCode || `#${appointment.id}`}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <AppIcon name="close" size={18} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Thông tin lịch hẹn */}
            <View style={styles.infoBox}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Nhân viên</Text>
                <Text style={styles.infoValue}>{appointment.staffName}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Thời gian</Text>
                <Text style={styles.infoValue}>
                  {appointment.startTime} – {appointment.endTime} ·{' '}
                  {formatDateDisplay(appointment.appointmentDate)}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Địa điểm</Text>
                <Text style={styles.infoValue}>{appointment.location}</Text>
              </View>
              {appointment.hairStyleName ? (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Kiểu tóc</Text>
                  <Text style={[styles.infoValue, { color: '#60A5FA' }]}>
                    {appointment.hairStyleName}
                  </Text>
                </View>
              ) : null}
              {appointment.consultationNote || appointment.note ? (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Ghi chú</Text>
                  <Text style={styles.infoValue}>
                    {appointment.consultationNote || appointment.note}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Kết quả thử kiểu tóc AI */}
            {aiImageUri ? (
              <View style={styles.aiSection}>
                <View style={styles.aiHeaderRow}>
                  <View style={styles.aiTitleGroup}>
                    <AppIcon name="sparkle" size={15} color="#60A5FA" />
                    <Text style={styles.aiSectionTitle}>
                      Kết quả thử kiểu tóc AI
                    </Text>
                  </View>
                  <Text style={styles.aiHintText}>Chạm ảnh để phóng to</Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.9}
                  style={styles.aiImageWrapper}
                  onPress={() => setZoomed(true)}
                >
                  <Image
                    source={{ uri: aiImageUri }}
                    style={styles.aiImage}
                    resizeMode="cover"
                  />
                  {appointment.hairStyleName ? (
                    <View style={styles.aiCaptionOverlay}>
                      <Text style={styles.aiCaptionText} numberOfLines={1}>
                        {appointment.hairStyleName}
                      </Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              </View>
            ) : null}

            {/* Danh sách dịch vụ */}
            <View style={styles.servicesBox}>
              <Text style={styles.sectionLabel}>DỊCH VỤ ĐÃ CHỌN</Text>
              {appointment.services.map((svc) => (
                <View key={String(svc.id)} style={styles.serviceRow}>
                  <Text style={styles.serviceName}>{svc.name}</Text>
                  <Text style={styles.servicePrice}>
                    {formatCurrency(svc.price)}
                  </Text>
                </View>
              ))}
              <View style={styles.divider} />
              {appointment.discountAmount > 0 ? (
                <View style={styles.serviceRow}>
                  <Text style={styles.discountLabel}>Ưu đãi / Giảm giá</Text>
                  <Text style={styles.discountValue}>
                    -{formatCurrency(appointment.discountAmount)}
                  </Text>
                </View>
              ) : null}
              <View style={styles.serviceRow}>
                <Text style={styles.totalLabel}>Tổng thanh toán</Text>
                <Text style={styles.totalValue}>
                  {formatCurrency(appointment.totalPrice)}
                </Text>
              </View>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.doneBtn} onPress={onClose}>
              <Text style={styles.doneBtnText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Fullscreen Zoom Overlay */}
        {zoomed && aiImageUri ? (
          <View style={styles.zoomOverlay}>
            <TouchableOpacity
              style={styles.zoomCloseBtn}
              onPress={() => setZoomed(false)}
            >
              <AppIcon name="close" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <Image
              source={{ uri: aiImageUri }}
              style={styles.zoomImage}
              resizeMode="contain"
            />
            {appointment.hairStyleName ? (
              <Text style={styles.zoomCaption}>{appointment.hairStyleName}</Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '88%',
    backgroundColor: '#0D172B',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1E3158',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1A2948',
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  codeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#60A5FA',
    marginTop: 4,
  },
  statusPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#15223B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    maxHeight: 520,
  },
  bodyContent: {
    padding: 16,
    gap: 14,
  },
  infoBox: {
    backgroundColor: '#111E36',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1D3054',
    padding: 13,
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  infoLabel: {
    fontSize: 12.5,
    color: '#8C9BB5',
    fontWeight: '600',
    flexShrink: 0,
  },
  infoValue: {
    fontSize: 13,
    color: '#F1F5F9',
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
    lineHeight: 18,
  },
  aiSection: {
    backgroundColor: '#10203D',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#25447A',
    padding: 12,
  },
  aiHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  aiTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  aiSectionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#DBEAFE',
  },
  aiHintText: {
    fontSize: 11,
    color: '#93C5FD',
  },
  aiImageWrapper: {
    width: '100%',
    height: 230,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#0A1324',
    borderWidth: 1,
    borderColor: '#1E3A6E',
  },
  aiImage: {
    width: '100%',
    height: '100%',
  },
  aiCaptionOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(9, 16, 33, 0.72)',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  aiCaptionText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  servicesBox: {
    backgroundColor: '#111E36',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1D3054',
    padding: 13,
    gap: 7,
  },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#8C9BB5',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  serviceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  serviceName: {
    fontSize: 13,
    color: '#E2E8F0',
    fontWeight: '600',
    flex: 1,
  },
  servicePrice: {
    fontSize: 13,
    color: '#CBD5E1',
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#1E3154',
    marginVertical: 4,
  },
  discountLabel: {
    fontSize: 12.5,
    color: '#34D399',
    fontWeight: '600',
  },
  discountValue: {
    fontSize: 13,
    color: '#34D399',
    fontWeight: '700',
  },
  totalLabel: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '800',
  },
  totalValue: {
    fontSize: 15,
    color: '#60A5FA',
    fontWeight: '800',
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#1A2948',
  },
  doneBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  doneBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  zoomOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    zIndex: 30,
  },
  zoomCloseBtn: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 52 : 28,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 31,
  },
  zoomImage: {
    width: '100%',
    height: '78%',
  },
  zoomCaption: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '700',
    color: '#E2E8F0',
    textAlign: 'center',
  },
});
