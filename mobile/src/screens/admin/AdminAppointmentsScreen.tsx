import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import {
  ConsultationAIContext,
  ConsultationModal,
} from '../../components/ConsultationModal';
import { AITryOnResultRecord, HairStyleItem } from '../../types/hairstyle';
import { useToast } from '../../components/Toast';
import { useDialog } from '../../components/CustomDialog';
import {
  AdminAppointmentItem,
  AdminAppointmentStatus,
  AdminStaffOption,
  AdminReassignCandidate,
  fetchAdminAppointmentsPagedApi,
  fetchAdminStaffOptions,
  fetchAdminReassignCandidatesApi,
  updateAdminAppointmentStatusApi,
  reassignAdminAppointmentApi,
} from '../../services/adminApi';

const PAGE_LIMIT = 10;

interface AdminAppointmentsScreenProps {
  onMenuPress: () => void;
  onNavigateToInvoices?: () => void;
  onOpenAITryOn?: (hairStyle?: HairStyleItem | null) => void;
  pendingAIResult?: {
    hairStyle: HairStyleItem;
    customOptions: Record<string, string>;
    result: AITryOnResultRecord | null;
    nonce: number;
  } | null;
  onConsumeAIResult?: () => void;
}

const STATUS_FILTERS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'Tất cả' },
  { key: 'PENDING', label: 'Chờ XN' },
  { key: 'CONFIRMED', label: 'Đã XN' },
  { key: 'COMPLETED', label: 'Hoàn thành' },
  { key: 'CANCELLED', label: 'Đã hủy' },
  { key: 'NO_SHOW', label: 'Không đến' },
];

const STATUS_META: Record<
  AdminAppointmentStatus,
  { label: string; color: string; bg: string }
> = {
  PENDING: { label: 'Chờ xác nhận', color: '#F59E0B', bg: '#F59E0B20' },
  CONFIRMED: { label: 'Đã xác nhận', color: '#38BDF8', bg: '#38BDF820' },
  COMPLETED: { label: 'Hoàn thành', color: '#10B981', bg: '#10B98120' },
  CANCELLED: { label: 'Đã hủy', color: '#EF4444', bg: '#EF444420' },
  NO_SHOW: { label: 'Không đến', color: '#F97316', bg: '#F9731620' },
};

const formatCurrency = (val: number) =>
  `${Math.round(Number(val || 0)).toLocaleString('vi-VN')}đ`;

export const AdminAppointmentsScreen: React.FC<AdminAppointmentsScreenProps> = ({
  onMenuPress,
  onNavigateToInvoices,
  onOpenAITryOn,
  pendingAIResult,
  onConsumeAIResult,
}) => {
  const toast = useToast();
  const dialog = useDialog();

  const [appointments, setAppointments] = useState<AdminAppointmentItem[]>([]);
  const [staffOptions, setStaffOptions] = useState<AdminStaffOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [staffFilter, setStaffFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [busyId, setBusyId] = useState<string | null>(null);

  // Reassign Modal state
  const [reassignTarget, setReassignTarget] =
    useState<AdminAppointmentItem | null>(null);
  const [reassignStaffId, setReassignStaffId] = useState('');
  const [reassignDate, setReassignDate] = useState('');
  const [reassignStartTime, setReassignStartTime] = useState('');
  const [reassignEndTime, setReassignEndTime] = useState('');
  const [reassignCandidates, setReassignCandidates] = useState<
    AdminReassignCandidate[]
  >([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [savingReassign, setSavingReassign] = useState(false);

  // Tự động kiểm tra lịch trống, ca làm việc & chuyên môn nhân viên khi mở modal hoặc đổi ngày/giờ
  useEffect(() => {
    if (!reassignTarget) {
      setReassignCandidates([]);
      setReassignEndTime('');
      return;
    }
    const trimmedDate = reassignDate.trim();
    const trimmedTime = reassignStartTime.trim();
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate) ||
      !/^\d{2}:\d{2}$/.test(trimmedTime)
    ) {
      return;
    }

    let cancelled = false;
    setLoadingCandidates(true);
    const timer = setTimeout(() => {
      fetchAdminReassignCandidatesApi(reassignTarget.id, {
        date: trimmedDate,
        startTime: trimmedTime,
      })
        .then((res) => {
          if (cancelled) return;
          setReassignCandidates(res.candidates || []);
          setReassignEndTime(res.endTime || '');
        })
        .catch(() => {
          if (!cancelled) setReassignCandidates([]);
        })
        .finally(() => {
          if (!cancelled) setLoadingCandidates(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [reassignTarget, reassignDate, reassignStartTime]);

  // Create Invoice Modal state
  const [invoiceTarget, setInvoiceTarget] =
    useState<AdminAppointmentItem | null>(null);

  // Consultation / Finalize Services Modal state
  const [consultTarget, setConsultTarget] =
    useState<AdminAppointmentItem | null>(null);
  const [lastConsultAppt, setLastConsultAppt] =
    useState<AdminAppointmentItem | null>(null);
  const [consultAIContext, setConsultAIContext] =
    useState<ConsultationAIContext | null>(null);
  const lastConsumedAINonceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!pendingAIResult) return;
    if (lastConsumedAINonceRef.current === pendingAIResult.nonce) return;
    lastConsumedAINonceRef.current = pendingAIResult.nonce;

    const targetAppt =
      lastConsultAppt ||
      appointments.find(
        (a) => a.status === 'CONFIRMED' || a.status === 'PENDING',
      ) ||
      null;
    if (targetAppt) {
      setConsultAIContext({
        hairStyleId: String(pendingAIResult.hairStyle.id),
        customOptions: pendingAIResult.customOptions,
        aiTryOnResultId: pendingAIResult.result?.id || null,
        aiTryOnResultImageUrl: pendingAIResult.result?.resultImageUrl || null,
      });
      setConsultTarget(targetAppt);
    }
    if (onConsumeAIResult) onConsumeAIResult();
  }, [pendingAIResult, lastConsultAppt, appointments, onConsumeAIResult]);

  // Tải danh sách nhân viên 1 lần duy nhất (tách khỏi loadData để tránh gọi trùng API lịch hẹn)
  useEffect(() => {
    let mounted = true;
    fetchAdminStaffOptions()
      .then((list) => {
        if (mounted) setStaffOptions(list);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    try {
      const paged = await fetchAdminAppointmentsPagedApi({
        search: search.trim() || undefined,
        date: dateFilter.trim() || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        staffId: staffFilter !== 'all' ? staffFilter : undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setAppointments(paged.data);
      setTotal(paged.total);
      setTotalPages(paged.totalPages);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải danh sách lịch hẹn.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, dateFilter, statusFilter, staffFilter, page, toast]);

  useEffect(() => {
    setPage(1);
  }, [search, dateFilter, statusFilter, staffFilter]);

  useEffect(() => {
    if (search.trim().length > 0 || dateFilter.trim().length > 0) {
      const timer = setTimeout(() => {
        loadData();
      }, 220);
      return () => clearTimeout(timer);
    }
    loadData();
  }, [loadData, search, dateFilter]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const performStatusChange = async (
    item: AdminAppointmentItem,
    nextStatus: AdminAppointmentStatus,
  ) => {
    const labelMap: Record<AdminAppointmentStatus, string> = {
      PENDING: 'Chờ xác nhận',
      CONFIRMED: 'Đã xác nhận',
      COMPLETED: 'Hoàn thành',
      CANCELLED: 'Đã hủy',
      NO_SHOW: 'Không đến',
    };

    const run = async () => {
      setBusyId(item.id);
      try {
        await updateAdminAppointmentStatusApi(item.id, nextStatus);
        toast.success(
          `Lịch hẹn #${item.id} → ${labelMap[nextStatus]}`,
          'Cập nhật trạng thái',
        );
        loadData();
      } catch (err: any) {
        toast.error(err?.message || 'Không thể đổi trạng thái lịch hẹn.');
      } finally {
        setBusyId(null);
      }
    };

    if (nextStatus === 'CANCELLED' || nextStatus === 'NO_SHOW') {
      dialog.confirm({
        type: 'warning',
        title: `Chuyển sang "${labelMap[nextStatus]}"?`,
        message: `Xác nhận cập nhật lịch hẹn #${item.id} của khách ${item.customerName} sang trạng thái ${labelMap[nextStatus]}.`,
        confirmText: 'Xác nhận',
        cancelText: 'Hủy',
        onConfirm: run,
      });
    } else {
      await run();
    }
  };

  const openReassignModal = (item: AdminAppointmentItem) => {
    setReassignTarget(item);
    setReassignStaffId(item.staffId);
    setReassignDate(item.appointmentDate);
    setReassignStartTime(item.startTime);
  };

  const handleSaveReassign = async () => {
    if (!reassignTarget) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(reassignDate.trim())) {
      toast.warning('Ngày hẹn phải đúng định dạng YYYY-MM-DD');
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(reassignStartTime.trim())) {
      toast.warning('Giờ bắt đầu phải đúng định dạng HH:mm');
      return;
    }

    const chosenCandidate = reassignCandidates.find(
      (c) => c.id === reassignStaffId,
    );
    if (chosenCandidate && !chosenCandidate.canAssign) {
      toast.warning(
        `${chosenCandidate.fullName} không thể nhận lịch: ${chosenCandidate.availabilityReason}`,
      );
      return;
    }

    setSavingReassign(true);
    try {
      await reassignAdminAppointmentApi(reassignTarget.id, {
        staffId: reassignStaffId,
        appointmentDate: reassignDate.trim(),
        startTime: reassignStartTime.trim(),
      });
      toast.success(
        `Đã điều phối lại lịch hẹn #${reassignTarget.id}`,
        'Thành công',
      );
      setReassignTarget(null);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể đổi nhân viên / khung giờ.');
    } finally {
      setSavingReassign(false);
    }
  };

  const openCreateInvoiceModal = (item: AdminAppointmentItem) => {
    setInvoiceTarget(item);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={onMenuPress}>
          <AppIcon name="menu" size={22} color="#F8FAFC" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Quản lý lịch hẹn</Text>
          <Text style={styles.headerSubtitle}>
            Điều phối nhân viên & trạng thái
          </Text>
        </View>
        <TouchableOpacity style={styles.iconBtn} onPress={handleRefresh}>
          <AppIcon name="refresh" size={18} color="#38BDF8" />
        </TouchableOpacity>
      </View>

      {/* Search & Date Filter */}
      <View style={styles.filterBlock}>
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <AppIcon name="search" size={16} color="#94A3B8" />
            <TextInput
              style={styles.searchInput}
              placeholder="Tìm tên khách, SĐT, mã lịch..."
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
          <View style={styles.dateBox}>
            <TextInput
              style={styles.dateInput}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#64748B"
              value={dateFilter}
              onChangeText={setDateFilter}
              maxLength={10}
            />
            {dateFilter.length > 0 && (
              <TouchableOpacity onPress={() => setDateFilter('')}>
                <Text style={styles.clearText}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Status Chips */}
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

        {/* Staff Chips */}
        {staffOptions.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            <TouchableOpacity
              style={[
                styles.staffChip,
                staffFilter === 'all' && styles.staffChipActive,
              ]}
              onPress={() => setStaffFilter('all')}
            >
              <Text
                style={[
                  styles.staffChipText,
                  staffFilter === 'all' && styles.staffChipTextActive,
                ]}
              >
                Tất cả NV
              </Text>
            </TouchableOpacity>
            {staffOptions.map((st) => {
              const active = staffFilter === st.id;
              return (
                <TouchableOpacity
                  key={st.id}
                  style={[styles.staffChip, active && styles.staffChipActive]}
                  onPress={() => setStaffFilter(st.id)}
                >
                  <Text
                    style={[
                      styles.staffChipText,
                      active && styles.staffChipTextActive,
                    ]}
                  >
                    {st.fullName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Appointment List */}
      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#38BDF8" />
          <Text style={styles.loadingText}>Đang tải danh sách lịch hẹn...</Text>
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
            Tổng {total} lịch hẹn (Trang {page}/{totalPages})
          </Text>

          {appointments.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Không có lịch hẹn nào</Text>
              <Text style={styles.emptyDesc}>
                Thử thay đổi bộ lọc ngày, nhân viên hoặc trạng thái.
              </Text>
            </View>
          ) : (
            appointments.map((item) => {
              const meta =
                STATUS_META[item.status] || STATUS_META.PENDING;
              const isBusy = busyId === item.id;
              const canReassign =
                item.status === 'PENDING' || item.status === 'CONFIRMED';

              return (
                <View key={item.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={styles.idRow}>
                      <Text style={styles.idText}>#{item.id}</Text>
                      <Text style={styles.dateBadge}>
                        {item.appointmentDate} · {item.startTime} -{' '}
                        {item.endTime}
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
                        {item.customerName}{' '}
                        {item.customerPhone ? `(${item.customerPhone})` : ''}
                      </Text>
                    </View>
                    <View style={styles.infoRow}>
                      <AppIcon name="scissors" size={13} color="#94A3B8" />
                      <Text style={styles.staffLine}>
                        Stylist: {item.staffName}
                      </Text>
                    </View>
                    {item.hairStyleName ? (
                      <View style={styles.infoRow}>
                        <AppIcon name="hair" size={13} color="#A78BFA" />
                        <Text style={styles.hairLine}>
                          Kiểu tóc: {item.hairStyleName}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Services */}
                  {item.services.length > 0 && (
                    <View style={styles.serviceBox}>
                      {item.services.map((s) => (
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

                  {(() => {
                    const svcSubtotal = (item.services || []).reduce(
                      (sum, s) => sum + Number(s.price || 0),
                      0,
                    );
                    const discountAmt = Math.max(
                      0,
                      svcSubtotal - Number(item.totalPrice || 0),
                    );
                    return discountAmt > 0 ? (
                      <View style={styles.discountRow}>
                        <Text style={styles.discountLabel}>
                          Ưu đãi VIP (10%)
                        </Text>
                        <Text style={styles.discountValue}>
                          -{formatCurrency(discountAmt)}
                        </Text>
                      </View>
                    ) : null;
                  })()}

                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Tổng dự kiến</Text>
                    <Text style={styles.totalValue}>
                      {formatCurrency(item.totalPrice)}
                    </Text>
                  </View>

                  {item.hasInvoice && (
                    <View style={[styles.invoiceNotice, styles.infoRow]}>
                      <AppIcon name="receipt" size={14} color="#34D399" />
                      <Text style={styles.invoiceNoticeText}>
                        Đã xuất hóa đơn #{item.invoiceId} (
                        {item.invoiceStatus === 'PAID'
                          ? 'Đã thanh toán'
                          : item.invoiceStatus === 'REFUNDED'
                          ? 'Hoàn tiền'
                          : 'Chưa thanh toán'}
                        )
                      </Text>
                    </View>
                  )}

                  {/* Strict State Transition Actions */}
                  <View style={styles.actionsRow}>
                    {isBusy ? (
                      <ActivityIndicator size="small" color="#38BDF8" />
                    ) : (
                      <>
                        {item.allowedNextStatuses.includes('CONFIRMED') && (
                          <TouchableOpacity
                            style={[styles.actionBtn, styles.btnPrimary]}
                            onPress={() =>
                              performStatusChange(item, 'CONFIRMED')
                            }
                          >
                            <Text style={styles.actionBtnText}>Xác nhận</Text>
                          </TouchableOpacity>
                        )}
                        {item.allowedNextStatuses.includes('COMPLETED') && (
                          <TouchableOpacity
                            style={[styles.actionBtn, styles.btnSuccess]}
                            onPress={() =>
                              performStatusChange(item, 'COMPLETED')
                            }
                          >
                            <Text style={styles.actionBtnText}>Hoàn thành</Text>
                          </TouchableOpacity>
                        )}
                        {canReassign && (
                          <TouchableOpacity
                            style={[styles.actionBtn, styles.btnOutline]}
                            onPress={() => openReassignModal(item)}
                          >
                            <Text style={styles.actionBtnOutlineText}>
                              Đổi NV/Giờ
                            </Text>
                          </TouchableOpacity>
                        )}
                        {canReassign && !item.hasInvoice && (
                          <TouchableOpacity
                            style={[styles.actionBtn, styles.btnConsult]}
                            onPress={() => {
                              setConsultAIContext(null);
                              setLastConsultAppt(item);
                              setConsultTarget(item);
                            }}
                          >
                            <Text style={styles.actionBtnConsultText}>
                              Chốt dịch vụ
                            </Text>
                          </TouchableOpacity>
                        )}
                        {item.allowedNextStatuses.includes('NO_SHOW') && (
                          <TouchableOpacity
                            style={[styles.actionBtn, styles.btnWarn]}
                            onPress={() => performStatusChange(item, 'NO_SHOW')}
                          >
                            <Text style={styles.actionBtnText}>Không đến</Text>
                          </TouchableOpacity>
                        )}
                        {item.allowedNextStatuses.includes('CANCELLED') && (
                          <TouchableOpacity
                            style={[styles.actionBtn, styles.btnDanger]}
                            onPress={() =>
                              performStatusChange(item, 'CANCELLED')
                            }
                          >
                            <Text style={styles.actionBtnText}>Hủy</Text>
                          </TouchableOpacity>
                        )}
                        {item.status === 'COMPLETED' && !item.hasInvoice && (
                          <TouchableOpacity
                            style={[styles.actionBtn, styles.btnGold]}
                            onPress={() => openCreateInvoiceModal(item)}
                          >
                            <Text style={styles.actionBtnDarkText}>
                              + Tạo hóa đơn
                            </Text>
                          </TouchableOpacity>
                        )}
                      </>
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

      {/* Reassign Staff / Time Modal */}
      {reassignTarget !== null && (
        <Modal
          visible={true}
          transparent
          animationType="fade"
          onRequestClose={() => setReassignTarget(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                Điều phối lịch hẹn #{reassignTarget.id}
              </Text>
              <Text style={styles.modalSubtitle}>
                Khách: {reassignTarget.customerName}
                {reassignTarget.services?.length
                  ? ` · ${reassignTarget.services.map((s) => s.name).join(' + ')}`
                  : ''}
              </Text>

              <View style={styles.reassignDateTimeRow}>
                <View style={{ flex: 1.2 }}>
                  <Text style={styles.inputLabel}>Ngày hẹn (YYYY-MM-DD)</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={reassignDate}
                    onChangeText={setReassignDate}
                    placeholder="2026-12-22"
                    placeholderTextColor="#64748B"
                  />
                </View>
                <View style={{ flex: 0.9 }}>
                  <Text style={styles.inputLabel}>Giờ bắt đầu (HH:mm)</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={reassignStartTime}
                    onChangeText={setReassignStartTime}
                    placeholder="10:00"
                    placeholderTextColor="#64748B"
                  />
                </View>
              </View>

              <View style={styles.candidatesHeaderRow}>
                <Text style={styles.inputLabel}>
                  Chọn nhân viên phụ trách
                  {reassignEndTime
                    ? ` (${reassignStartTime.trim()}–${reassignEndTime})`
                    : ''}
                </Text>
                {loadingCandidates ? (
                  <ActivityIndicator size="small" color="#38BDF8" />
                ) : (
                  <Text style={styles.candidatesSummaryText}>
                    {reassignCandidates.filter((c) => c.canAssign).length}/
                    {reassignCandidates.length} có thể đổi
                  </Text>
                )}
              </View>

              <ScrollView
                style={styles.candidatesList}
                contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
                showsVerticalScrollIndicator={false}
              >
                {reassignCandidates.length > 0 ? (
                  reassignCandidates.map((st) => {
                    const selected = reassignStaffId === st.id;
                    const disabled = !st.canAssign;
                    return (
                      <TouchableOpacity
                        key={st.id}
                        style={[
                          styles.candidateCard,
                          selected && styles.candidateCardSelected,
                          disabled && styles.candidateCardDisabled,
                        ]}
                        activeOpacity={disabled ? 1 : 0.8}
                        onPress={() => {
                          if (disabled) {
                            toast.warning(
                              `${st.fullName}: ${st.availabilityReason}`,
                              'Không thể đổi sang nhân viên này',
                            );
                            return;
                          }
                          setReassignStaffId(st.id);
                        }}
                      >
                        <View style={styles.candidateTopRow}>
                          <View style={styles.candidateNameRow}>
                            <Text
                              style={[
                                styles.candidateName,
                                selected && { color: '#38BDF8' },
                                disabled && { color: '#94A3B8' },
                              ]}
                              numberOfLines={1}
                            >
                              {st.fullName}
                            </Text>
                            {st.isCurrentStaff && (
                              <View style={styles.currentStaffPill}>
                                <Text style={styles.currentStaffPillText}>
                                  Hiện tại
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text style={styles.candidateRatingText}>
                            ★ {st.ratingAvg.toFixed(1)} · {st.experienceYears}n KN
                          </Text>
                        </View>

                        <View style={styles.candidateBadgesRow}>
                          <View
                            style={[
                              styles.availPill,
                              st.canAssign
                                ? styles.availPillOk
                                : styles.availPillBlocked,
                            ]}
                          >
                            <Text
                              style={[
                                styles.availPillText,
                                st.canAssign
                                  ? styles.availPillTextOk
                                  : styles.availPillTextBlocked,
                              ]}
                              numberOfLines={1}
                            >
                              {st.availabilityReason}
                            </Text>
                          </View>

                          {st.totalServicesCount > 0 && (
                            <View
                              style={[
                                styles.specPill,
                                st.specialtyMatched
                                  ? styles.specPillOk
                                  : styles.specPillWarn,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.specPillText,
                                  st.specialtyMatched
                                    ? styles.specPillTextOk
                                    : styles.specPillTextWarn,
                                ]}
                              >
                                {st.matchedServicesCount ===
                                st.totalServicesCount
                                  ? `Đúng chuyên môn (${st.matchedServicesCount}/${st.totalServicesCount})`
                                  : st.matchedServicesCount > 0
                                  ? `Khớp ${st.matchedServicesCount}/${st.totalServicesCount} DV`
                                  : 'Khác chuyên môn'}
                              </Text>
                            </View>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })
                ) : (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.modalStaffRow}
                  >
                    {staffOptions.map((st) => {
                      const selected = reassignStaffId === st.id;
                      return (
                        <TouchableOpacity
                          key={st.id}
                          style={[
                            styles.modalStaffChip,
                            selected && styles.modalStaffChipSelected,
                          ]}
                          onPress={() => setReassignStaffId(st.id)}
                        >
                          <Text
                            style={[
                              styles.modalStaffChipText,
                              selected && styles.modalStaffChipTextSelected,
                            ]}
                          >
                            {st.fullName}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                )}
              </ScrollView>

              <View style={styles.modalBtns}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => setReassignTarget(null)}
                  disabled={savingReassign}
                >
                  <Text style={styles.modalCancelText}>Đóng</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.modalSaveBtn}
                  onPress={handleSaveReassign}
                  disabled={savingReassign}
                >
                  {savingReassign ? (
                    <ActivityIndicator size="small" color="#0B1222" />
                  ) : (
                    <Text style={styles.modalSaveText}>Lưu thay đổi</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* Shared Create Invoice Modal */}
      <AdminCreateInvoiceModal
        visible={invoiceTarget !== null}
        lockedAppointment={invoiceTarget}
        onClose={() => setInvoiceTarget(null)}
        onCreated={() => {
          loadData();
          if (onNavigateToInvoices) {
            onNavigateToInvoices();
          }
        }}
      />

      {/* Shared Consultation & Finalize Services Modal */}
      <ConsultationModal
        visible={consultTarget !== null}
        appointment={consultTarget}
        aiContext={consultAIContext}
        onClose={() => setConsultTarget(null)}
        onSaved={() => {
          setConsultAIContext(null);
          loadData();
        }}
        onOpenAITryOn={(hs) => {
          if (consultTarget) setLastConsultAppt(consultTarget);
          if (onOpenAITryOn) onOpenAITryOn(hs);
        }}
      />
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
  filterBlock: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    gap: 8,
  },
  searchRow: { flexDirection: 'row', gap: 8 },
  searchBox: {
    flex: 1.5,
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
  dateBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
  },
  dateInput: { flex: 1, color: '#F8FAFC', fontSize: 12 },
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
  staffChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  staffChipActive: { backgroundColor: '#1E293B', borderColor: '#60A5FA' },
  staffChipText: { color: '#94A3B8', fontSize: 11, fontWeight: '600' },
  staffChipTextActive: { color: '#60A5FA' },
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
  emptyDesc: { color: '#94A3B8', fontSize: 12, marginTop: 4 },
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
    alignItems: 'center',
  },
  idRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  idText: { color: '#38BDF8', fontWeight: '700', fontSize: 14 },
  dateBadge: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: { fontSize: 11, fontWeight: '700' },
  infoGrid: { gap: 5 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  customerName: { color: '#F8FAFC', fontSize: 14, fontWeight: '700' },
  staffLine: { color: '#94A3B8', fontSize: 12 },
  hairLine: { color: '#A78BFA', fontSize: 12 },
  serviceBox: {
    backgroundColor: '#0B1222',
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  serviceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  serviceName: { color: '#CBD5E1', fontSize: 12, flex: 1, marginRight: 8 },
  servicePrice: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingTop: 8,
  },
  totalLabel: { color: '#94A3B8', fontSize: 12 },
  totalValue: { color: '#38BDF8', fontSize: 15, fontWeight: '700' },
  discountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  discountLabel: { color: '#94A3B8', fontSize: 12 },
  discountValue: { color: '#F87171', fontSize: 12, fontWeight: '700' },
  invoiceNotice: {
    backgroundColor: '#10B98115',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#10B98140',
  },
  invoiceNoticeText: { color: '#34D399', fontSize: 12, fontWeight: '600' },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  btnPrimary: { backgroundColor: '#0284C7' },
  btnSuccess: { backgroundColor: '#059669' },
  btnWarn: { backgroundColor: '#D97706' },
  btnDanger: { backgroundColor: '#DC2626' },
  btnGold: { backgroundColor: '#F59E0B' },
  btnOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#475569',
  },
  btnConsult: {
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  actionBtnConsultText: { color: '#38BDF8', fontSize: 12, fontWeight: '700' },
  actionBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  actionBtnDarkText: { color: '#0B1222', fontSize: 12, fontWeight: '700' },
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
  },
  modalTitle: { color: '#F8FAFC', fontSize: 17, fontWeight: '700' },
  modalSubtitle: { color: '#94A3B8', fontSize: 13, marginTop: 2, marginBottom: 14 },
  inputLabel: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 10,
  },
  modalStaffRow: { gap: 8, paddingBottom: 4 },
  modalStaffChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#0B1222',
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalStaffChipSelected: {
    backgroundColor: '#38BDF820',
    borderColor: '#38BDF8',
  },
  modalStaffChipText: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  modalStaffChipTextSelected: { color: '#38BDF8' },
  reassignDateTimeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 4,
  },
  candidatesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  candidatesSummaryText: {
    color: '#34D399',
    fontSize: 11.5,
    fontWeight: '700',
  },
  candidatesList: {
    maxHeight: 255,
    marginTop: 4,
  },
  candidateCard: {
    backgroundColor: '#0B1222',
    borderWidth: 1,
    borderColor: '#24344D',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 6,
  },
  candidateCardSelected: {
    borderColor: '#38BDF8',
    backgroundColor: '#0E223D',
  },
  candidateCardDisabled: {
    opacity: 0.62,
    borderColor: '#1E293B',
  },
  candidateTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  candidateNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  candidateName: {
    color: '#F8FAFC',
    fontSize: 13.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  currentStaffPill: {
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  currentStaffPillText: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '700',
  },
  candidateRatingText: {
    color: '#FBBF24',
    fontSize: 11.5,
    fontWeight: '700',
  },
  candidateBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  availPill: {
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  availPillOk: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  availPillBlocked: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  availPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  availPillTextOk: {
    color: '#34D399',
  },
  availPillTextBlocked: {
    color: '#FCA5A5',
  },
  specPill: {
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  specPillOk: {
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
    borderColor: 'rgba(96, 165, 250, 0.35)',
  },
  specPillWarn: {
    backgroundColor: 'rgba(148, 163, 184, 0.12)',
    borderColor: 'rgba(148, 163, 184, 0.3)',
  },
  specPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  specPillTextOk: {
    color: '#93C5FD',
  },
  specPillTextWarn: {
    color: '#94A3B8',
  },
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
  modalBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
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
