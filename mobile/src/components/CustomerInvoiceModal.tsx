import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { AppIcon } from './AppIcon';
import {
  AppointmentInvoiceSummary,
  AppointmentRecord,
} from '../types/booking';
import { ensureCustomerInvoiceApi } from '../services/bookingApi';
import { formatVietnamDateTime } from '../utils/vietnamTime';

interface CustomerInvoiceModalProps {
  visible: boolean;
  appointment: AppointmentRecord | null;
  isReviewed?: boolean;
  onClose: () => void;
  onOpenReview?: (appointment: AppointmentRecord) => void;
  onInvoiceCreated?: (
    appointmentId: string,
    invoice: AppointmentInvoiceSummary,
  ) => void;
}

const SALON_BANK = {
  bankId: 'MB',
  bankName: 'MB Bank (Ngân hàng Quân Đội)',
  accountNo: '0900000001',
  accountName: 'SALON HAIR STUDIO',
};

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  CASH: 'Tiền mặt tại quầy',
  BANK_TRANSFER: 'Chuyển khoản ngân hàng',
  MOMO: 'Ví MoMo',
  VNPAY: 'VNPAY',
  CREDIT_CARD: 'Thẻ tín dụng',
};

const formatCurrency = (val: number) =>
  `${Math.round(Number(val || 0)).toLocaleString('vi-VN')}đ`;

const formatDateTime = (iso?: string | null) =>
  formatVietnamDateTime(iso, '—');

export const CustomerInvoiceModal: React.FC<CustomerInvoiceModalProps> = ({
  visible,
  appointment,
  isReviewed = false,
  onClose,
  onOpenReview,
  onInvoiceCreated,
}) => {
  const [payTab, setPayTab] = useState<'vietqr' | 'counter'>('vietqr');
  const [qrLoading, setQrLoading] = useState(true);
  const [qrError, setQrError] = useState(false);
  const [qrRetryKey, setQrRetryKey] = useState(0);
  const [createdInvoice, setCreatedInvoice] =
    useState<AppointmentInvoiceSummary | null>(null);
  const [creatingInvoice, setCreatingInvoice] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !appointment) {
      setCreatedInvoice(null);
      setCreateError(null);
      return;
    }

    if (appointment.invoice) {
      setCreatedInvoice(appointment.invoice);
      setCreateError(null);
      return;
    }

    let cancelled = false;
    setCreatingInvoice(true);
    setCreateError(null);
    ensureCustomerInvoiceApi(appointment.id)
      .then((inv) => {
        if (cancelled) return;
        setCreatedInvoice(inv);
        if (onInvoiceCreated) {
          onInvoiceCreated(appointment.id, inv);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setCreateError(err?.message || 'Không thể khởi tạo hóa đơn thanh toán.');
        }
      })
      .finally(() => {
        if (!cancelled) setCreatingInvoice(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, appointment, onInvoiceCreated]);

  const invoice = appointment?.invoice || createdInvoice || null;
  const isPaid = invoice?.paymentStatus === 'PAID';
  const isRefunded = invoice?.paymentStatus === 'REFUNDED';
  const isUnpaid = invoice?.paymentStatus === 'UNPAID';

  const servicesSubtotal = (appointment?.services || []).reduce(
    (sum, s) => sum + Number(s.price || 0),
    0,
  );
  const displaySubtotal = invoice
    ? invoice.subtotal
    : servicesSubtotal || Number(appointment?.totalPrice || 0);
  const displayAmount = invoice
    ? invoice.amount
    : Number(appointment?.totalPrice || 0);
  const displayDiscount = invoice
    ? invoice.discount
    : Math.max(0, displaySubtotal - displayAmount);

  const transferContent = invoice
    ? `SALON HD${invoice.id}`
    : appointment
    ? `SALON LH${appointment.id}`
    : 'SALON';
  const vietQrUrl =
    displayAmount > 0
      ? `https://img.vietqr.io/image/${SALON_BANK.bankId}-${
          SALON_BANK.accountNo
        }-compact2.png?amount=${Math.round(
          displayAmount,
        )}&addInfo=${encodeURIComponent(
          transferContent,
        )}&accountName=${encodeURIComponent(SALON_BANK.accountName)}`
      : '';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>
                {invoice ? `Hóa đơn #${invoice.id}` : 'Thông tin thanh toán'}
              </Text>
              <Text style={styles.subtitle}>
                Lịch hẹn {appointment?.bookingCode} ·{' '}
                {appointment?.appointmentDate} {appointment?.startTime}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <AppIcon name="close" size={16} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Status Banner */}
            <View
              style={[
                styles.statusBanner,
                isPaid
                  ? styles.statusPaid
                  : isRefunded
                  ? styles.statusRefunded
                  : styles.statusUnpaid,
              ]}
            >
              <AppIcon
                name={isPaid ? 'check' : isRefunded ? 'alert' : 'clock'}
                size={16}
                color={
                  isPaid ? '#34D399' : isRefunded ? '#F87171' : '#FBBF24'
                }
              />
              <Text
                style={[
                  styles.statusText,
                  {
                    color: isPaid
                      ? '#34D399'
                      : isRefunded
                      ? '#F87171'
                      : '#FBBF24',
                  },
                ]}
              >
                {isPaid
                  ? `Đã thanh toán lúc ${formatDateTime(invoice?.paidAt)}`
                  : isRefunded
                  ? 'Hóa đơn đã được hoàn tiền'
                  : invoice
                  ? 'Chờ thanh toán'
                  : 'Chờ thanh toán (Thu ngân sẽ xác nhận & xuất hóa đơn)'}
              </Text>
            </View>

            {/* Finalized Services Breakdown */}
            <View style={styles.sectionBox}>
              <Text style={styles.sectionTitle}>Dịch vụ đã thực hiện</Text>
              {(appointment?.services || []).map((svc) => (
                <View key={svc.id} style={styles.itemRow}>
                  <Text style={styles.itemName}>• {svc.name}</Text>
                  <Text style={styles.itemPrice}>
                    {formatCurrency(svc.price)}
                  </Text>
                </View>
              ))}

              <View style={styles.divider} />

              <View style={styles.itemRow}>
                <Text style={styles.mutedLabel}>Tạm tính</Text>
                <Text style={styles.itemPrice}>
                  {formatCurrency(displaySubtotal)}
                </Text>
              </View>
              {displayDiscount > 0 && (
                <View style={styles.itemRow}>
                  <Text style={styles.mutedLabel}>Giảm giá / Ưu đãi</Text>
                  <Text style={styles.discountPrice}>
                    -{formatCurrency(displayDiscount)}
                  </Text>
                </View>
              )}
              <View style={[styles.itemRow, { marginTop: 4 }]}>
                <Text style={styles.totalLabel}>Tổng thanh toán</Text>
                <Text style={styles.totalValue}>
                  {formatCurrency(displayAmount)}
                </Text>
              </View>
            </View>

            {/* Đang tự động tạo hóa đơn khi khách bấm Thanh toán */}
            {!invoice && creatingInvoice && (
              <View style={styles.pendingBox}>
                <ActivityIndicator size="small" color="#38BDF8" />
                <Text style={styles.pendingTitle}>
                  Đang tạo hóa đơn & mã VietQR...
                </Text>
              </View>
            )}

            {!invoice && !creatingInvoice && createError && (
              <View style={styles.pendingBox}>
                <AppIcon name="alert" size={24} color="#F87171" />
                <Text style={styles.pendingTitle}>Chưa tạo được hóa đơn</Text>
                <Text style={styles.pendingDesc}>{createError}</Text>
              </View>
            )}

            {/* Payment Methods (chỉ hiển thị khi đã có hóa đơn UNPAID) */}
            {isUnpaid && (
              <View style={styles.paySection}>
                <View style={styles.payTabRow}>
                  <TouchableOpacity
                    style={[
                      styles.payTabBtn,
                      payTab === 'vietqr' && styles.payTabBtnActive,
                    ]}
                    onPress={() => setPayTab('vietqr')}
                  >
                    <Text
                      style={[
                        styles.payTabText,
                        payTab === 'vietqr' && styles.payTabTextActive,
                      ]}
                    >
                      Chuyển khoản VietQR
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.payTabBtn,
                      payTab === 'counter' && styles.payTabBtnActive,
                    ]}
                    onPress={() => setPayTab('counter')}
                  >
                    <Text
                      style={[
                        styles.payTabText,
                        payTab === 'counter' && styles.payTabTextActive,
                      ]}
                    >
                      Thanh toán tại quầy
                    </Text>
                  </TouchableOpacity>
                </View>

                {payTab === 'vietqr' ? (
                  <View style={styles.qrBox}>
                    <Text style={styles.qrHint}>
                      Quét mã bằng ứng dụng ngân hàng (đã điền sẵn số tiền & nội
                      dung)
                    </Text>
                    <View style={styles.qrFrame}>
                      {qrError ? (
                        <TouchableOpacity
                          style={styles.qrFallback}
                          onPress={() => {
                            setQrError(false);
                            setQrLoading(true);
                            setQrRetryKey((k) => k + 1);
                          }}
                        >
                          <AppIcon name="refresh" size={22} color="#38BDF8" />
                          <Text style={styles.qrFallbackText}>
                            Không tải được QR. Chạm để thử lại
                          </Text>
                        </TouchableOpacity>
                      ) : (
                        <>
                          {qrLoading && (
                            <ActivityIndicator
                              size="small"
                              color="#0284C7"
                              style={{ position: 'absolute' }}
                            />
                          )}
                          <Image
                            key={qrRetryKey}
                            source={{ uri: vietQrUrl }}
                            style={styles.qrImage}
                            resizeMode="contain"
                            onLoadStart={() => setQrLoading(true)}
                            onLoadEnd={() => setQrLoading(false)}
                            onError={() => {
                              setQrLoading(false);
                              setQrError(true);
                            }}
                          />
                        </>
                      )}
                    </View>
                    <View style={styles.bankInfoBox}>
                      <Text style={styles.bankLine}>
                        Ngân hàng: {SALON_BANK.bankName}
                      </Text>
                      <Text style={styles.bankLine}>
                        Số TK: {SALON_BANK.accountNo} ({SALON_BANK.accountName})
                      </Text>
                      <Text style={styles.bankLine}>
                        Số tiền: {formatCurrency(displayAmount)}
                      </Text>
                      <Text style={styles.bankLineHighlight}>
                        Nội dung CK: {transferContent}
                      </Text>
                    </View>
                    <Text style={styles.confirmNote}>
                      Sau khi chuyển khoản thành công, vui lòng báo thu ngân xác
                      nhận để hoàn tất hóa đơn.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.counterBox}>
                    <Text style={styles.counterCode}>
                      {invoice
                        ? `MÃ HÓA ĐƠN: #${invoice.id}`
                        : `MÃ LỊCH HẸN: #${appointment?.id}`}
                    </Text>
                    <Text style={styles.counterAmount}>
                      {formatCurrency(displayAmount)}
                    </Text>
                    <Text style={styles.counterDesc}>
                      Vui lòng xuất trình mã này tại quầy thu ngân để thanh toán
                      bằng tiền mặt, thẻ tín dụng hoặc ví điện tử (MoMo /
                      VNPAY).
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* Paid receipt details */}
            {isPaid && invoice && invoice.payments.length > 0 && (
              <View style={styles.sectionBox}>
                <Text style={styles.sectionTitle}>Chi tiết thanh toán</Text>
                {invoice.payments.map((p) => (
                  <View key={p.id} style={styles.itemRow}>
                    <Text style={styles.mutedLabel}>
                      {PAYMENT_METHOD_LABEL[p.paymentMethod] ||
                        p.paymentMethod}
                      {p.transactionCode ? ` (${p.transactionCode})` : ''}
                    </Text>
                    <Text style={styles.itemPrice}>
                      {formatCurrency(p.amount)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          {/* Footer */}
          <View style={styles.footerRow}>
            <TouchableOpacity style={styles.closeFooterBtn} onPress={onClose}>
              <Text style={styles.closeFooterText}>Đóng</Text>
            </TouchableOpacity>
            {isPaid && appointment && onOpenReview && (
              <TouchableOpacity
                style={styles.reviewBtn}
                onPress={() => {
                  onClose();
                  onOpenReview(appointment);
                }}
              >
                <AppIcon name="star" size={14} color="#0B1222" />
                <Text style={styles.reviewBtnText}>
                  {isReviewed ? 'Xem đánh giá' : 'Đánh giá dịch vụ'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: '#111827',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1E293B',
    maxHeight: '88%',
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    gap: 10,
  },
  title: { color: '#F8FAFC', fontSize: 17, fontWeight: '700' },
  subtitle: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#0B1222',
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: { padding: 16, gap: 12 },
  pendingBox: {
    backgroundColor: '#0B1222',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  pendingTitle: { color: '#F8FAFC', fontSize: 15, fontWeight: '700' },
  pendingDesc: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusPaid: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  statusUnpaid: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  statusRefunded: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  statusText: { fontSize: 12.5, fontWeight: '700', flex: 1 },
  sectionBox: {
    backgroundColor: '#0B1222',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    gap: 6,
  },
  sectionTitle: {
    color: '#CBD5E1',
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  itemName: { color: '#E2E8F0', fontSize: 13, flex: 1 },
  itemPrice: { color: '#F8FAFC', fontSize: 13, fontWeight: '600' },
  mutedLabel: { color: '#94A3B8', fontSize: 12.5, flex: 1 },
  discountPrice: { color: '#F87171', fontSize: 13, fontWeight: '600' },
  divider: { height: 1, backgroundColor: '#1E293B', marginVertical: 4 },
  totalLabel: { color: '#F8FAFC', fontSize: 14, fontWeight: '700' },
  totalValue: { color: '#10B981', fontSize: 17, fontWeight: '800' },
  paySection: { gap: 10 },
  payTabRow: { flexDirection: 'row', gap: 8 },
  payTabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#0B1222',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  payTabBtnActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderColor: '#38BDF8',
  },
  payTabText: { color: '#94A3B8', fontSize: 12, fontWeight: '700' },
  payTabTextActive: { color: '#38BDF8' },
  qrBox: {
    backgroundColor: '#0B1222',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    gap: 10,
  },
  qrHint: { color: '#CBD5E1', fontSize: 12, textAlign: 'center' },
  qrFrame: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 8,
    width: 210,
    height: 210,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrImage: { width: 194, height: 194 },
  qrFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
  },
  qrFallbackText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  bankInfoBox: { width: '100%', gap: 4, marginTop: 4 },
  bankLine: { color: '#CBD5E1', fontSize: 12 },
  bankLineHighlight: { color: '#38BDF8', fontSize: 12.5, fontWeight: '700' },
  confirmNote: {
    color: '#94A3B8',
    fontSize: 11.5,
    textAlign: 'center',
    lineHeight: 17,
  },
  counterBox: {
    backgroundColor: '#0B1222',
    borderRadius: 12,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    gap: 6,
  },
  counterCode: { color: '#38BDF8', fontSize: 16, fontWeight: '800' },
  counterAmount: { color: '#10B981', fontSize: 22, fontWeight: '800' },
  counterDesc: {
    color: '#94A3B8',
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 4,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    backgroundColor: '#0B1222',
  },
  closeFooterBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  closeFooterText: { color: '#CBD5E1', fontSize: 13, fontWeight: '600' },
  reviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F59E0B',
  },
  reviewBtnText: { color: '#0B1222', fontSize: 13, fontWeight: '700' },
});
