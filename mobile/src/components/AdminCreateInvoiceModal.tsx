import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { useToast } from './Toast';
import {
  AdminAppointmentItem,
  AdminInvoiceItem,
  createAdminInvoiceApi,
  fetchAdminAppointmentsApi,
} from '../services/adminApi';

interface AdminCreateInvoiceModalProps {
  visible: boolean;
  /** Nếu truyền vào, modal sẽ khóa đúng lịch hẹn này (dùng từ màn Quản lý lịch hẹn). Nếu không, modal tự tải danh sách lịch hẹn hoàn thành chưa có hóa đơn (dùng từ màn Hóa đơn & Thanh toán). */
  lockedAppointment?: AdminAppointmentItem | null;
  onClose: () => void;
  onCreated?: (invoice: AdminInvoiceItem) => void;
}

const formatCurrency = (val: number) =>
  `${Math.round(Number(val || 0)).toLocaleString('vi-VN')}đ`;

export const AdminCreateInvoiceModal: React.FC<AdminCreateInvoiceModalProps> = ({
  visible,
  lockedAppointment = null,
  onClose,
  onCreated,
}) => {
  const toast = useToast();

  const [eligibleAppointments, setEligibleAppointments] = useState<
    AdminAppointmentItem[]
  >([]);
  const [loadingEligible, setLoadingEligible] = useState(false);
  const [selectedApptId, setSelectedApptId] = useState('');
  const [discountInput, setDiscountInput] = useState('0');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDiscountInput('0');

    if (lockedAppointment) {
      setSelectedApptId(lockedAppointment.id);
      setEligibleAppointments([lockedAppointment]);
      setLoadingEligible(false);
      return;
    }

    let cancelled = false;
    setLoadingEligible(true);
    setSelectedApptId('');
    fetchAdminAppointmentsApi({ status: 'COMPLETED' })
      .then((completed) => {
        if (cancelled) return;
        const withoutInvoice = completed.filter((a) => !a.hasInvoice);
        setEligibleAppointments(withoutInvoice);
        if (withoutInvoice.length > 0) {
          setSelectedApptId(withoutInvoice[0].id);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          toast.error(err?.message || 'Không thể tải lịch hẹn đã hoàn thành.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingEligible(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, lockedAppointment, toast]);

  const activeAppt = lockedAppointment
    ? lockedAppointment
    : eligibleAppointments.find((a) => a.id === selectedApptId) || null;

  const parsedDiscount = Math.max(
    0,
    Number(discountInput.replace(/[^0-9]/g, '')) || 0,
  );
  const previewSubtotal = activeAppt
    ? activeAppt.services && activeAppt.services.length > 0
      ? activeAppt.services.reduce((s, svc) => s + Number(svc.price || 0), 0)
      : Number(activeAppt.totalPrice || 0)
    : 0;
  const previewTotal = Math.max(0, previewSubtotal - parsedDiscount);

  const handleSubmit = async () => {
    const targetId = lockedAppointment?.id || selectedApptId;
    if (!targetId) {
      toast.warning('Vui lòng chọn một lịch hẹn đã hoàn thành.');
      return;
    }
    setCreating(true);
    try {
      const inv = await createAdminInvoiceApi({
        appointmentId: targetId,
        discount: parsedDiscount,
      });
      toast.success(
        `Đã tạo hóa đơn #${inv.id} (${formatCurrency(inv.amount)})`,
        'Tạo hóa đơn thành công',
      );
      onClose();
      if (onCreated) onCreated(inv);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tạo hóa đơn.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Tạo hóa đơn mới</Text>
          <Text style={styles.modalSubtitle}>
            {lockedAppointment
              ? `Xuất hóa đơn cho lịch hẹn đã hoàn thành #${lockedAppointment.id}`
              : 'Chỉ lịch hẹn đã hoàn thành và chưa có hóa đơn mới được tạo.'}
          </Text>

          {loadingEligible ? (
            <ActivityIndicator
              size="small"
              color="#38BDF8"
              style={{ marginVertical: 20 }}
            />
          ) : !lockedAppointment && eligibleAppointments.length === 0 ? (
            <View style={styles.emptyModalBox}>
              <Text style={styles.emptyModalText}>
                Hiện không có lịch hẹn hoàn thành nào chưa xuất hóa đơn.
              </Text>
            </View>
          ) : (
            <>
              {lockedAppointment ? (
                <View style={styles.lockedSummaryCard}>
                  <View style={styles.apptOptionTop}>
                    <Text style={styles.apptOptionTitle}>
                      #{lockedAppointment.id} · {lockedAppointment.customerName}
                    </Text>
                    <Text style={styles.apptOptionPrice}>
                      {formatCurrency(previewSubtotal)}
                    </Text>
                  </View>
                  <Text style={styles.apptOptionSub}>
                    {lockedAppointment.appointmentDate}{' '}
                    {lockedAppointment.startTime} · NV:{' '}
                    {lockedAppointment.staffName}
                  </Text>
                  {lockedAppointment.services.length > 0 && (
                    <View style={styles.servicesList}>
                      {lockedAppointment.services.map((s) => (
                        <View key={s.id} style={styles.serviceRow}>
                          <Text style={styles.serviceName} numberOfLines={1}>
                            • {s.name}
                          </Text>
                          <Text style={styles.servicePrice}>
                            {formatCurrency(s.price)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              ) : (
                <>
                  <Text style={styles.inputLabel}>
                    Chọn lịch hẹn hoàn thành
                  </Text>
                  <ScrollView style={styles.apptPickerList}>
                    {eligibleAppointments.map((a) => {
                      const selected = selectedApptId === a.id;
                      const apptSub =
                        a.services.length > 0
                          ? a.services.reduce(
                              (s, svc) => s + Number(svc.price || 0),
                              0,
                            )
                          : Number(a.totalPrice || 0);
                      return (
                        <TouchableOpacity
                          key={a.id}
                          style={[
                            styles.apptOption,
                            selected && styles.apptOptionSelected,
                          ]}
                          onPress={() => setSelectedApptId(a.id)}
                        >
                          <View style={styles.apptOptionTop}>
                            <Text style={styles.apptOptionTitle}>
                              #{a.id} · {a.customerName}
                            </Text>
                            <Text style={styles.apptOptionPrice}>
                              {formatCurrency(apptSub)}
                            </Text>
                          </View>
                          <Text style={styles.apptOptionSub}>
                            {a.appointmentDate} {a.startTime} · NV:{' '}
                            {a.staffName}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </>
              )}

              <Text style={styles.inputLabel}>Giảm giá (VNĐ)</Text>
              <TextInput
                style={styles.modalInput}
                value={discountInput}
                onChangeText={setDiscountInput}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor="#64748B"
              />

              <View style={styles.previewBox}>
                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>Tạm tính</Text>
                  <Text style={styles.priceVal}>
                    {formatCurrency(previewSubtotal)}
                  </Text>
                </View>
                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>Giảm giá</Text>
                  <Text style={styles.discountVal}>
                    -{formatCurrency(parsedDiscount)}
                  </Text>
                </View>
                <View style={[styles.priceRow, styles.priceTotalRow]}>
                  <Text style={styles.totalLabel}>Thành tiền</Text>
                  <Text style={styles.totalVal}>
                    {formatCurrency(previewTotal)}
                  </Text>
                </View>
              </View>
            </>
          )}

          <View style={styles.modalBtns}>
            <TouchableOpacity
              style={styles.modalCancelBtn}
              onPress={onClose}
              disabled={creating}
            >
              <Text style={styles.modalCancelText}>Đóng</Text>
            </TouchableOpacity>
            {(lockedAppointment || eligibleAppointments.length > 0) && (
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleSubmit}
                disabled={creating || loadingEligible}
              >
                {creating ? (
                  <ActivityIndicator size="small" color="#0B1222" />
                ) : (
                  <Text style={styles.modalSaveText}>Xuất hóa đơn</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E293B',
    maxHeight: '85%',
  },
  modalTitle: { color: '#F8FAFC', fontSize: 17, fontWeight: '700' },
  modalSubtitle: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 3,
    marginBottom: 10,
  },
  inputLabel: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 10,
  },
  emptyModalBox: {
    backgroundColor: '#0B1222',
    borderRadius: 10,
    padding: 16,
    marginVertical: 10,
  },
  emptyModalText: { color: '#94A3B8', fontSize: 13, textAlign: 'center' },
  lockedSummaryCard: {
    backgroundColor: '#0B1222',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#38BDF8',
    gap: 4,
  },
  servicesList: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    gap: 3,
  },
  serviceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  serviceName: { color: '#CBD5E1', fontSize: 12, flex: 1, marginRight: 8 },
  servicePrice: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  apptPickerList: { maxHeight: 170 },
  apptOption: {
    backgroundColor: '#0B1222',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 8,
  },
  apptOptionSelected: {
    borderColor: '#38BDF8',
    backgroundColor: '#38BDF815',
  },
  apptOptionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  apptOptionTitle: { color: '#F8FAFC', fontSize: 13, fontWeight: '700' },
  apptOptionPrice: { color: '#38BDF8', fontSize: 13, fontWeight: '700' },
  apptOptionSub: { color: '#94A3B8', fontSize: 11, marginTop: 2 },
  modalInput: {
    backgroundColor: '#0B1222',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    color: '#F8FAFC',
    fontSize: 14,
  },
  previewBox: {
    backgroundColor: '#0B1222',
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
    gap: 5,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceLabel: { color: '#94A3B8', fontSize: 12 },
  priceVal: { color: '#E2E8F0', fontSize: 12, fontWeight: '600' },
  discountVal: { color: '#F87171', fontSize: 12, fontWeight: '600' },
  priceTotalRow: {
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingTop: 6,
    marginTop: 2,
  },
  totalLabel: { color: '#F8FAFC', fontSize: 13, fontWeight: '700' },
  totalVal: { color: '#10B981', fontSize: 16, fontWeight: '700' },
  modalBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  modalCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalCancelText: { color: '#CBD5E1', fontWeight: '600', fontSize: 13 },
  modalSaveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#38BDF8',
    minWidth: 110,
    alignItems: 'center',
  },
  modalSaveText: { color: '#0B1222', fontWeight: '700', fontSize: 13 },
});
