import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Modal,
} from 'react-native';
import { AppIcon } from '../../components/AppIcon';
import { AdminCreateInvoiceModal } from '../../components/AdminCreateInvoiceModal';
import { AdminPaginationBar } from '../../components/AdminPaginationBar';
import { formatVietnamDateTime } from '../../utils/vietnamTime';
import { useToast } from '../../components/Toast';
import { useDialog } from '../../components/CustomDialog';
import {
  AdminInvoiceItem,
  fetchAdminInvoicesPagedApi,
  updateAdminInvoiceApi,
  recordAdminPaymentApi,
  refundAdminInvoiceApi,
} from '../../services/adminApi';

const PAGE_LIMIT = 10;

interface AdminInvoicesScreenProps {
  onMenuPress: () => void;
}

const STATUS_FILTERS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'Tất cả' },
  { key: 'UNPAID', label: 'Chưa thanh toán' },
  { key: 'PAID', label: 'Đã thanh toán' },
  { key: 'REFUNDED', label: 'Hoàn tiền' },
];

const PAYMENT_METHODS: Array<{ key: string; label: string }> = [
  { key: 'CASH', label: 'Tiền mặt' },
  { key: 'BANK_TRANSFER', label: 'Chuyển khoản' },
  { key: 'MOMO', label: 'Ví MoMo' },
  { key: 'VNPAY', label: 'VNPAY' },
  { key: 'CREDIT_CARD', label: 'Thẻ tín dụng' },
];

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  CASH: 'Tiền mặt',
  BANK_TRANSFER: 'Chuyển khoản',
  MOMO: 'Ví MoMo',
  VNPAY: 'VNPAY',
  CREDIT_CARD: 'Thẻ tín dụng',
};

const INVOICE_STATUS_META: Record<
  AdminInvoiceItem['paymentStatus'],
  { label: string; color: string; bg: string }
> = {
  UNPAID: { label: 'Chưa thanh toán', color: '#F59E0B', bg: '#F59E0B20' },
  PAID: { label: 'Đã thanh toán', color: '#10B981', bg: '#10B98120' },
  REFUNDED: { label: 'Đã hoàn tiền', color: '#EF4444', bg: '#EF444420' },
};

const formatCurrency = (val: number) =>
  `${Math.round(Number(val || 0)).toLocaleString('vi-VN')}đ`;

const formatDateTime = (iso?: string | null) =>
  formatVietnamDateTime(iso, '—');

export const AdminInvoicesScreen: React.FC<AdminInvoicesScreenProps> = ({
  onMenuPress,
}) => {
  const toast = useToast();
  const dialog = useDialog();

  const [invoices, setInvoices] = useState<AdminInvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Create invoice modal
  const [createVisible, setCreateVisible] = useState(false);

  // Payment modal
  const [payTarget, setPayTarget] = useState<AdminInvoiceItem | null>(null);
  const [payMethod, setPayMethod] = useState('CASH');
  const [txCode, setTxCode] = useState('');
  const [recordingPay, setRecordingPay] = useState(false);

  // Edit UNPAID invoice modal
  const [editTarget, setEditTarget] = useState<AdminInvoiceItem | null>(null);
  const [editDiscount, setEditDiscount] = useState('0');
  const [savingEdit, setSavingEdit] = useState(false);

  // Printable Receipt modal
  const [receiptTarget, setReceiptTarget] = useState<AdminInvoiceItem | null>(
    null,
  );

  const loadInvoices = useCallback(async () => {
    try {
      const paged = await fetchAdminInvoicesPagedApi({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: search.trim() || undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setInvoices(paged.data);
      setTotal(paged.total);
      setTotalPages(paged.totalPages);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải danh sách hóa đơn.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter, search, page, toast]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, search]);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      loadInvoices();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadInvoices]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadInvoices();
  };

  const openCreateModal = () => {
    setCreateVisible(true);
  };

  const openPayModal = (inv: AdminInvoiceItem) => {
    setPayTarget(inv);
    setPayMethod('CASH');
    setTxCode('');
  };

  const openEditModal = (inv: AdminInvoiceItem) => {
    setEditTarget(inv);
    setEditDiscount(String(Math.round(inv.discount || 0)));
  };

  const parsedEditDiscount = Math.max(
    0,
    Number(editDiscount.replace(/[^0-9]/g, '')) || 0,
  );
  const editPreviewTotal = Math.max(
    0,
    (editTarget?.subtotal || 0) - parsedEditDiscount,
  );

  const handleSaveEditInvoice = async () => {
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      const updated = await updateAdminInvoiceApi(editTarget.id, {
        discount: parsedEditDiscount,
      });
      toast.success(
        `Đã cập nhật HĐ #${updated.id} (${formatCurrency(updated.amount)})`,
        'Cập nhật hóa đơn',
      );
      setEditTarget(null);
      loadInvoices();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể cập nhật hóa đơn.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRecordPayment = async () => {
    if (!payTarget) return;
    setRecordingPay(true);
    try {
      await recordAdminPaymentApi(payTarget.id, {
        paymentMethod: payMethod,
        transactionCode: txCode.trim() || undefined,
      });
      toast.success(
        `Đã thanh toán hóa đơn #${payTarget.id} bằng ${PAYMENT_METHOD_LABEL[payMethod] || payMethod}`,
        'Thanh toán thành công',
      );
      setPayTarget(null);
      loadInvoices();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể ghi nhận thanh toán.');
    } finally {
      setRecordingPay(false);
    }
  };

  const handleRefund = (inv: AdminInvoiceItem) => {
    dialog.confirm({
      type: 'warning',
      title: `Hoàn tiền hóa đơn #${inv.id}?`,
      message: `Xác nhận hoàn tiền ${formatCurrency(inv.amount)} cho khách ${inv.customerName}. Trạng thái hóa đơn sẽ chuyển sang Hoàn tiền.`,
      confirmText: 'Hoàn tiền',
      cancelText: 'Hủy',
      onConfirm: async () => {
        try {
          await refundAdminInvoiceApi(inv.id);
          toast.success(`Đã hoàn tiền hóa đơn #${inv.id}`);
          loadInvoices();
        } catch (err: any) {
          toast.error(err?.message || 'Không thể hoàn tiền hóa đơn.');
        }
      },
    });
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={onMenuPress}>
          <AppIcon name="menu" size={22} color="#F8FAFC" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Hóa đơn & Thanh toán</Text>
          <Text style={styles.headerSubtitle}>
            Thu ngân, in phiếu & đối soát
          </Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={openCreateModal}>
          <Text style={styles.addBtnText}>+ Tạo HĐ</Text>
        </TouchableOpacity>
      </View>

      {/* Search & Status Filters */}
      <View style={styles.filterBlock}>
        <View style={styles.searchBox}>
          <AppIcon name="search" size={16} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm mã HĐ, tên khách, SĐT..."
            placeholderTextColor="#64748B"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Text style={styles.clearText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setStatusFilter(f.key)}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Invoice List */}
      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#38BDF8" />
          <Text style={styles.loadingText}>Đang tải danh sách hóa đơn...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#38BDF8"
            />
          }
        >
          <Text style={styles.countText}>
            Tổng {total} hóa đơn (Trang {page}/{totalPages})
          </Text>

          {invoices.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Chưa có hóa đơn nào</Text>
              <Text style={styles.emptyDesc}>
                Nhấn "+ Tạo HĐ" để xuất hóa đơn từ các lịch hẹn đã hoàn thành.
              </Text>
            </View>
          ) : (
            invoices.map((inv) => {
              const meta =
                INVOICE_STATUS_META[inv.paymentStatus] ||
                INVOICE_STATUS_META.UNPAID;
              const isPaid = inv.paymentStatus === 'PAID';
              const isUnpaid = inv.paymentStatus === 'UNPAID';

              return (
                <View key={inv.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View>
                      <Text style={styles.invoiceId}>
                        HĐ #{inv.id}{' '}
                        <Text style={styles.apptRef}>
                          (Lịch #{inv.appointmentId})
                        </Text>
                      </Text>
                      <Text style={styles.dateText}>
                        {inv.appointmentDate} · {inv.startTime}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: meta.bg },
                      ]}
                    >
                      <Text
                        style={[styles.statusText, { color: meta.color }]}
                      >
                        {meta.label}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.infoGrid}>
                    <View style={styles.infoRow}>
                      <AppIcon name="user" size={14} color="#38BDF8" />
                      <Text style={styles.customerName}>
                        {inv.customerName}{' '}
                        {inv.customerPhone ? `(${inv.customerPhone})` : ''}
                      </Text>
                    </View>
                    <View style={styles.infoRow}>
                      <AppIcon name="scissors" size={13} color="#94A3B8" />
                      <Text style={styles.staffLine}>
                        Stylist: {inv.staffName}
                      </Text>
                    </View>
                  </View>

                  {/* Pricing summary */}
                  <View style={styles.priceBox}>
                    <View style={styles.priceRow}>
                      <Text style={styles.priceLabel}>Tạm tính</Text>
                      <Text style={styles.priceVal}>
                        {formatCurrency(inv.subtotal)}
                      </Text>
                    </View>
                    {inv.discount > 0 && (
                      <View style={styles.priceRow}>
                        <Text style={styles.priceLabel}>Giảm giá</Text>
                        <Text style={styles.discountVal}>
                          -{formatCurrency(inv.discount)}
                        </Text>
                      </View>
                    )}
                    <View style={[styles.priceRow, styles.priceTotalRow]}>
                      <Text style={styles.totalLabel}>Tổng thanh toán</Text>
                      <Text style={styles.totalVal}>
                        {formatCurrency(inv.amount)}
                      </Text>
                    </View>
                  </View>

                  {isPaid && (
                    <View style={styles.infoRow}>
                      <AppIcon name="lock" size={12} color="#64748B" />
                      <Text style={styles.lockedHint}>
                        Đã khóa sau thanh toán · {formatDateTime(inv.paidAt)}
                      </Text>
                    </View>
                  )}

                  {/* Actions */}
                  <View style={styles.actionsRow}>
                    {isUnpaid && (
                      <>
                        <TouchableOpacity
                          style={[styles.actionBtn, styles.btnSuccess]}
                          onPress={() => openPayModal(inv)}
                        >
                          <Text style={styles.actionBtnText}>
                            Ghi nhận thanh toán
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actionBtn, styles.btnEdit]}
                          onPress={() => openEditModal(inv)}
                        >
                          <Text style={styles.actionBtnEditText}>
                            Cập nhật HĐ
                          </Text>
                        </TouchableOpacity>
                      </>
                    )}
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.btnOutline]}
                      onPress={() => setReceiptTarget(inv)}
                    >
                      <Text style={styles.actionBtnOutlineText}>
                        Xem / In phiếu
                      </Text>
                    </TouchableOpacity>
                    {isPaid && (
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.btnDanger]}
                        onPress={() => handleRefund(inv)}
                      >
                        <Text style={styles.actionBtnText}>Hoàn tiền</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })
          )}
          <AdminPaginationBar
            page={page}
            totalPages={totalPages}
            total={total}
            limit={PAGE_LIMIT}
            onPageChange={setPage}
          />
        </ScrollView>
      )}

      {/* Modal 1: Shared Create Invoice Modal */}
      <AdminCreateInvoiceModal
        visible={createVisible}
        onClose={() => setCreateVisible(false)}
        onCreated={() => loadInvoices()}
      />

      {/* Modal 1b: Update UNPAID Invoice (Discount / Final Amount) */}
      <Modal
        visible={editTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setEditTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              Cập nhật HĐ #{editTarget?.id}
            </Text>
            <Text style={styles.modalSubtitle}>
              Khách: {editTarget?.customerName} · Chỉ sửa được khi hóa đơn chưa
              thanh toán
            </Text>

            <Text style={styles.inputLabel}>Giảm giá (VNĐ)</Text>
            <TextInput
              style={styles.modalInput}
              value={editDiscount}
              onChangeText={setEditDiscount}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor="#64748B"
            />

            <View style={[styles.priceBox, { marginTop: 12 }]}>
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>Tạm tính</Text>
                <Text style={styles.priceVal}>
                  {formatCurrency(editTarget?.subtotal || 0)}
                </Text>
              </View>
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>Giảm giá mới</Text>
                <Text style={styles.discountVal}>
                  -{formatCurrency(parsedEditDiscount)}
                </Text>
              </View>
              <View style={[styles.priceRow, styles.priceTotalRow]}>
                <Text style={styles.totalLabel}>Thành tiền mới</Text>
                <Text style={styles.totalVal}>
                  {formatCurrency(editPreviewTotal)}
                </Text>
              </View>
            </View>

            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setEditTarget(null)}
                disabled={savingEdit}
              >
                <Text style={styles.modalCancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleSaveEditInvoice}
                disabled={savingEdit}
              >
                {savingEdit ? (
                  <ActivityIndicator size="small" color="#0B1222" />
                ) : (
                  <Text style={styles.modalSaveText}>Lưu cập nhật</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal 2: Record Payment */}
      <Modal
        visible={payTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPayTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              Thanh toán HĐ #{payTarget?.id}
            </Text>
            <Text style={styles.modalSubtitle}>
              Khách: {payTarget?.customerName} · Số tiền:{' '}
              {formatCurrency(payTarget?.amount || 0)}
            </Text>

            <Text style={styles.inputLabel}>Phương thức thanh toán</Text>
            <View style={styles.methodGrid}>
              {PAYMENT_METHODS.map((m) => {
                const selected = payMethod === m.key;
                return (
                  <TouchableOpacity
                    key={m.key}
                    style={[
                      styles.methodChip,
                      selected && styles.methodChipSelected,
                    ]}
                    onPress={() => setPayMethod(m.key)}
                  >
                    <Text
                      style={[
                        styles.methodChipText,
                        selected && styles.methodChipTextSelected,
                      ]}
                    >
                      {m.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.inputLabel}>
              Mã giao dịch (tùy chọn - chuyển khoản/ví)
            </Text>
            <TextInput
              style={styles.modalInput}
              value={txCode}
              onChangeText={setTxCode}
              placeholder="VD: FT261208001..."
              placeholderTextColor="#64748B"
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setPayTarget(null)}
                disabled={recordingPay}
              >
                <Text style={styles.modalCancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleRecordPayment}
                disabled={recordingPay}
              >
                {recordingPay ? (
                  <ActivityIndicator size="small" color="#0B1222" />
                ) : (
                  <Text style={styles.modalSaveText}>Xác nhận thu tiền</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal 3: Printable Receipt Preview */}
      <Modal
        visible={receiptTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setReceiptTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.receiptCard}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.receiptBrand}>SALON HAIR STUDIO</Text>
              <Text style={styles.receiptHeading}>PHIẾU HÓA ĐƠN DỊCH VỤ</Text>
              <Text style={styles.receiptMeta}>
                Mã HĐ: #{receiptTarget?.id} · Lịch hẹn: #
                {receiptTarget?.appointmentId}
              </Text>
              <Text style={styles.receiptMeta}>
                Ngày: {receiptTarget?.appointmentDate} {receiptTarget?.startTime}
              </Text>

              <View style={styles.receiptDivider} />

              <Text style={styles.receiptLine}>
                Khách hàng: {receiptTarget?.customerName}
              </Text>
              {receiptTarget?.customerPhone ? (
                <Text style={styles.receiptLine}>
                  SĐT: {receiptTarget.customerPhone}
                </Text>
              ) : null}
              <Text style={styles.receiptLine}>
                Stylist: {receiptTarget?.staffName}
              </Text>

              <View style={styles.receiptDivider} />

              <Text style={styles.receiptSectionTitle}>Chi tiết dịch vụ</Text>
              {receiptTarget?.services.map((s) => (
                <View key={s.id} style={styles.receiptItemRow}>
                  <Text style={styles.receiptItemName}>{s.name}</Text>
                  <Text style={styles.receiptItemPrice}>
                    {formatCurrency(s.priceAtBooking)}
                  </Text>
                </View>
              ))}

              <View style={styles.receiptDivider} />

              <View style={styles.receiptItemRow}>
                <Text style={styles.receiptLine}>Tạm tính</Text>
                <Text style={styles.receiptLine}>
                  {formatCurrency(receiptTarget?.subtotal || 0)}
                </Text>
              </View>
              {(receiptTarget?.discount || 0) > 0 && (
                <View style={styles.receiptItemRow}>
                  <Text style={styles.receiptLine}>Giảm giá</Text>
                  <Text style={styles.receiptLine}>
                    -{formatCurrency(receiptTarget?.discount || 0)}
                  </Text>
                </View>
              )}
              <View style={styles.receiptItemRow}>
                <Text style={styles.receiptTotalLabel}>TỔNG CỘNG</Text>
                <Text style={styles.receiptTotalVal}>
                  {formatCurrency(receiptTarget?.amount || 0)}
                </Text>
              </View>

              {receiptTarget?.payments && receiptTarget.payments.length > 0 && (
                <>
                  <View style={styles.receiptDivider} />
                  <Text style={styles.receiptSectionTitle}>
                    Thông tin thanh toán
                  </Text>
                  {receiptTarget.payments.map((p) => (
                    <Text key={p.id} style={styles.receiptLine}>
                      • {PAYMENT_METHOD_LABEL[p.paymentMethod] || p.paymentMethod}{' '}
                      ({formatCurrency(p.amount)})
                      {p.transactionCode ? ` · Mã GD: ${p.transactionCode}` : ''}
                    </Text>
                  ))}
                  <Text style={styles.receiptLine}>
                    Thời gian TT: {formatDateTime(receiptTarget.paidAt)}
                  </Text>
                </>
              )}
            </ScrollView>

            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setReceiptTarget(null)}
              >
                <Text style={styles.modalCancelText}>Đóng</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={() => {
                  toast.success(
                    `Đã chuẩn bị bản in cho hóa đơn #${receiptTarget?.id}`,
                    'In hóa đơn',
                  );
                  setReceiptTarget(null);
                }}
              >
                <Text style={styles.modalSaveText}>In hóa đơn</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B1222' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { flex: 1, marginHorizontal: 12 },
  headerTitle: { color: '#F8FAFC', fontSize: 18, fontWeight: '700' },
  headerSubtitle: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  addBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#38BDF8',
  },
  addBtnText: { color: '#0B1222', fontSize: 12, fontWeight: '700' },
  filterBlock: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    gap: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
    gap: 6,
  },
  searchInput: { flex: 1, color: '#F8FAFC', fontSize: 13 },
  clearText: { color: '#94A3B8', fontSize: 13, paddingHorizontal: 4 },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  chipActive: { backgroundColor: '#38BDF820', borderColor: '#38BDF8' },
  chipText: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#38BDF8' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { color: '#94A3B8', fontSize: 13 },
  list: { flex: 1 },
  listContent: { padding: 16, paddingBottom: 32, gap: 12 },
  countText: { color: '#94A3B8', fontSize: 12 },
  emptyCard: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  emptyTitle: { color: '#F8FAFC', fontSize: 15, fontWeight: '700' },
  emptyDesc: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    gap: 10,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  invoiceId: { color: '#38BDF8', fontSize: 15, fontWeight: '700' },
  apptRef: { color: '#94A3B8', fontSize: 12, fontWeight: '500' },
  dateText: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: '700' },
  infoGrid: { gap: 5 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  customerName: { color: '#F8FAFC', fontSize: 14, fontWeight: '700' },
  staffLine: { color: '#94A3B8', fontSize: 12 },
  priceBox: {
    backgroundColor: '#0B1222',
    borderRadius: 10,
    padding: 10,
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
  lockedHint: { color: '#64748B', fontSize: 11 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  btnSuccess: { backgroundColor: '#059669' },
  btnDanger: { backgroundColor: '#DC2626' },
  btnOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#475569',
  },
  btnEdit: {
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  actionBtnEditText: { color: '#38BDF8', fontSize: 12, fontWeight: '700' },
  actionBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  actionBtnOutlineText: { color: '#E2E8F0', fontSize: 12, fontWeight: '600' },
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
  modalSubtitle: { color: '#94A3B8', fontSize: 12, marginTop: 3, marginBottom: 10 },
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
  methodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  methodChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#0B1222',
    borderWidth: 1,
    borderColor: '#334155',
  },
  methodChipSelected: {
    backgroundColor: '#38BDF820',
    borderColor: '#38BDF8',
  },
  methodChipText: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  methodChipTextSelected: { color: '#38BDF8' },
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
  receiptCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#334155',
    maxHeight: '85%',
  },
  receiptBrand: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 1.2,
  },
  receiptHeading: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 6,
  },
  receiptMeta: {
    color: '#94A3B8',
    fontSize: 12,
    textAlign: 'center',
  },
  receiptDivider: {
    height: 1,
    backgroundColor: '#1E293B',
    marginVertical: 12,
  },
  receiptSectionTitle: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  receiptLine: { color: '#E2E8F0', fontSize: 13, marginBottom: 4 },
  receiptItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  receiptItemName: { color: '#CBD5E1', fontSize: 13, flex: 1, marginRight: 8 },
  receiptItemPrice: { color: '#F8FAFC', fontSize: 13, fontWeight: '600' },
  receiptTotalLabel: { color: '#F8FAFC', fontSize: 15, fontWeight: '800' },
  receiptTotalVal: { color: '#10B981', fontSize: 16, fontWeight: '800' },
});
