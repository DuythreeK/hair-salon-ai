import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { AppIcon } from '../../components/AppIcon';
import { useToast } from '../../components/Toast';
import { useCustomDialog } from '../../components/CustomDialog';
import {
  AdminCustomerDetail,
  AdminCustomerItem,
  fetchAdminCustomerDetailApi,
  fetchAdminCustomersApi,
  toggleAdminCustomerLockApi,
  updateAdminCustomerApi,
} from '../../services/adminApi';

interface AdminCustomersScreenProps {
  onMenuPress?: () => void;
}

const MEMBERSHIP_FILTERS = ['all', 'NORMAL', 'VIP'];
const STATUS_FILTERS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'Tất cả' },
  { key: '1', label: 'Đang hoạt động' },
  { key: '0', label: 'Đã khóa' },
];

export const AdminCustomersScreen: React.FC<AdminCustomersScreenProps> = ({
  onMenuPress,
}) => {
  const toast = useToast();
  const dialog = useCustomDialog();

  const [customers, setCustomers] = useState<AdminCustomerItem[]>([]);
  const [search, setSearch] = useState('');
  const [membershipFilter, setMembershipFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Detail & Edit modal
  const [detail, setDetail] = useState<AdminCustomerDetail | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editMembership, setEditMembership] = useState('NORMAL');
  const [saving, setSaving] = useState(false);

  const loadCustomers = useCallback(async () => {
    try {
      const res = await fetchAdminCustomersApi({
        search: search.trim() || undefined,
        membershipLevel: membershipFilter,
        isActive: statusFilter === 'all' ? undefined : statusFilter,
        page,
        limit: 12,
      });
      setCustomers(res.data);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải danh sách khách hàng', 'Lỗi');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, membershipFilter, statusFilter, page, toast]);

  useEffect(() => {
    setLoading(true);
    loadCustomers();
  }, [loadCustomers]);

  const handleOpenDetail = async (item: AdminCustomerItem) => {
    setDetailVisible(true);
    setEditMode(false);
    setLoadingDetail(true);
    try {
      const full = await fetchAdminCustomerDetailApi(item.id);
      setDetail(full);
      setEditName(full.fullName);
      setEditPhone(full.phoneNumber);
      setEditMembership(full.membershipLevel || 'NORMAL');
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải chi tiết', 'Lỗi');
      setDetailVisible(false);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!detail) return;
    if (!editName.trim() || !editPhone.trim()) {
      toast.warning('Vui lòng nhập đầy đủ họ tên và số điện thoại.', 'Thiếu thông tin');
      return;
    }
    setSaving(true);
    try {
      await updateAdminCustomerApi(detail.id, {
        fullName: editName.trim(),
        phoneNumber: editPhone.trim(),
        membershipLevel: editMembership,
      });
      toast.success('Đã cập nhật thông tin khách hàng.', 'Thành công');
      setEditMode(false);
      const updated = await fetchAdminCustomerDetailApi(detail.id);
      setDetail(updated);
      loadCustomers();
    } catch (err: any) {
      toast.error(err?.message || 'Cập nhật thất bại', 'Lỗi');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLock = (item: AdminCustomerItem) => {
    const nextActive = !item.isActive;
    dialog.confirm({
      title: nextActive ? 'Mở khóa tài khoản' : 'Khóa tài khoản khách hàng',
      message: nextActive
        ? `Cho phép khách hàng "${item.fullName}" đăng nhập lại hệ thống?`
        : `Khóa tài khoản "${item.fullName}"? Khách hàng sẽ không thể đăng nhập cho đến khi được mở khóa.`,
      type: nextActive ? 'info' : 'danger',
      confirmText: nextActive ? 'Mở khóa' : 'Khóa tài khoản',
      cancelText: 'Hủy',
      onConfirm: async () => {
        try {
          const res = await toggleAdminCustomerLockApi(item.id, nextActive);
          toast.success(res.message, 'Cập nhật trạng thái');
          loadCustomers();
          if (detail && detail.id === item.id) {
            setDetail({ ...detail, isActive: nextActive });
          }
        } catch (err: any) {
          toast.error(err?.message || 'Thao tác thất bại', 'Lỗi');
        }
      },
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={onMenuPress}>
          <AppIcon name="menu" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>QUẢN LÝ KHÁCH HÀNG</Text>
          <Text style={styles.headerSub}>Tổng cộng {total} tài khoản khách hàng</Text>
        </View>
        <View style={{ width: 38 }} />
      </View>

      {/* Search & Filters */}
      <View style={styles.filterBox}>
        <View style={styles.searchRow}>
          <AppIcon name="search" size={16} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm theo tên, email, SĐT..."
            placeholderTextColor="#64748B"
            value={search}
            onChangeText={(t) => {
              setSearch(t);
              setPage(1);
            }}
          />
        </View>
        <View style={styles.chipsRow}>
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => {
                  setStatusFilter(f.key);
                  setPage(1);
                }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
          {MEMBERSHIP_FILTERS.filter((m) => m !== 'all').map((m) => {
            const active = membershipFilter === m;
            return (
              <TouchableOpacity
                key={m}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => {
                  setMembershipFilter(active ? 'all' : m);
                  setPage(1);
                }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {m}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {loading && customers.length === 0 ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#38BDF8" />
        </View>
      ) : (
        <FlatList
          data={customers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadCustomers();
              }}
              tintColor="#38BDF8"
            />
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>Không tìm thấy khách hàng nào.</Text>
          }
          ListFooterComponent={
            totalPages > 1 ? (
              <View style={styles.paginationRow}>
                <TouchableOpacity
                  style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
                  disabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <Text style={styles.pageBtnText}>← Trước</Text>
                </TouchableOpacity>
                <Text style={styles.pageInfo}>
                  Trang {page} / {totalPages}
                </Text>
                <TouchableOpacity
                  style={[
                    styles.pageBtn,
                    page >= totalPages && styles.pageBtnDisabled,
                  ]}
                  disabled={page >= totalPages}
                  onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  <Text style={styles.pageBtnText}>Sau →</Text>
                </TouchableOpacity>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.85}
              onPress={() => handleOpenDetail(item)}
            >
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.fullName}</Text>
                  <Text style={styles.subText}>
                    {item.email} · {item.phoneNumber}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: item.isActive
                        ? 'rgba(52, 211, 153, 0.14)'
                        : 'rgba(248, 113, 113, 0.16)',
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: item.isActive ? '#34D399' : '#F87171',
                      fontSize: 11,
                      fontWeight: '700',
                    }}
                  >
                    {item.isActive ? 'Hoạt động' : 'Đã khóa'}
                  </Text>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <View style={styles.memberPill}>
                  <Text style={styles.memberText}>Hạng: {item.membershipLevel}</Text>
                </View>
                <Text style={styles.countText}>{item.appointmentCount} lịch hẹn</Text>
                <TouchableOpacity
                  style={[
                    styles.lockBtn,
                    !item.isActive && styles.unlockBtn,
                  ]}
                  onPress={() => handleToggleLock(item)}
                >
                  <Text style={styles.lockBtnText}>
                    {item.isActive ? 'Khóa TK' : 'Mở khóa'}
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      {/* Customer Detail & Edit Modal */}
      <Modal
        visible={detailVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chi tiết khách hàng</Text>
              <TouchableOpacity onPress={() => setDetailVisible(false)}>
                <AppIcon name="close" size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            {loadingDetail || !detail ? (
              <View style={{ padding: 30, alignItems: 'center' }}>
                <ActivityIndicator size="large" color="#38BDF8" />
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {editMode ? (
                  <View style={{ gap: 10, marginBottom: 14 }}>
                    <Text style={styles.inputLabel}>Họ và tên</Text>
                    <TextInput
                      style={styles.input}
                      value={editName}
                      onChangeText={setEditName}
                    />
                    <Text style={styles.inputLabel}>Số điện thoại</Text>
                    <TextInput
                      style={styles.input}
                      value={editPhone}
                      onChangeText={setEditPhone}
                      keyboardType="phone-pad"
                    />
                    <Text style={styles.inputLabel}>Hạng thành viên</Text>
                    <View style={styles.chipsRow}>
                      {['NORMAL', 'SILVER', 'GOLD', 'VIP'].map((lvl) => (
                        <TouchableOpacity
                          key={lvl}
                          style={[
                            styles.chip,
                            editMembership === lvl && styles.chipActive,
                          ]}
                          onPress={() => setEditMembership(lvl)}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              editMembership === lvl && styles.chipTextActive,
                            ]}
                          >
                            {lvl}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <Text style={styles.notePassword}>
                      * Vì lý do bảo mật, quản trị viên không thể xem hoặc chỉnh sửa mật khẩu của khách hàng.
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: '#1E293B' }]}
                        onPress={() => setEditMode(false)}
                      >
                        <Text style={styles.actionBtnText}>Hủy</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: '#2563EB' }]}
                        onPress={handleSaveEdit}
                        disabled={saving}
                      >
                        <Text style={styles.actionBtnText}>
                          {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View style={styles.infoBox}>
                    <Text style={styles.detailName}>{detail.fullName}</Text>
                    <Text style={styles.detailLine}>Email: {detail.email}</Text>
                    <Text style={styles.detailLine}>SĐT: {detail.phoneNumber}</Text>
                    <Text style={styles.detailLine}>
                      Hạng thành viên: {detail.membershipLevel} · Trạng thái:{' '}
                      {detail.isActive ? 'Đang hoạt động' : 'Đã khóa'}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: '#1E3A66' }]}
                        onPress={() => setEditMode(true)}
                      >
                        <Text style={styles.actionBtnText}>Sửa thông tin</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.actionBtn,
                          {
                            backgroundColor: detail.isActive
                              ? '#991B1B'
                              : '#065F46',
                          },
                        ]}
                        onPress={() => handleToggleLock(detail)}
                      >
                        <Text style={styles.actionBtnText}>
                          {detail.isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                <Text style={styles.sectionTitle}>
                  Lịch sử lịch hẹn ({detail.appointments.length})
                </Text>
                {detail.appointments.length === 0 ? (
                  <Text style={styles.emptyText}>Khách chưa có lịch hẹn nào.</Text>
                ) : (
                  detail.appointments.map((a) => (
                    <View key={a.id} style={styles.historyRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.historyTitle}>
                          #{a.id} · {a.appointmentDate} ({a.startTime} - {a.endTime})
                        </Text>
                        <Text style={styles.historySub}>
                          NV: {a.staffName} ·{' '}
                          {a.services.map((s) => s.name).join(', ') || 'Dịch vụ'}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.historyPrice}>
                          {Math.round(a.totalPrice).toLocaleString('vi-VN')}đ
                        </Text>
                        <Text style={styles.historyStatus}>{a.status}</Text>
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#07101E' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#14233C',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#122038',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { alignItems: 'center' },
  headerTitle: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '800' },
  headerSub: { color: '#8E9CAE', fontSize: 11.5, marginTop: 2 },
  filterBox: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0E1B31',
    borderWidth: 1,
    borderColor: '#1E3356',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13.5,
  },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#101D33',
    borderWidth: 1,
    borderColor: '#1C3052',
  },
  chipActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.18)',
    borderColor: '#38BDF8',
  },
  chipText: { color: '#8E9CAE', fontSize: 11.5, fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 16, paddingBottom: 32, gap: 10 },
  emptyText: { color: '#64748B', textAlign: 'center', paddingVertical: 24, fontSize: 13 },
  card: {
    backgroundColor: '#0E1B31',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1B2E4E',
    padding: 14,
    gap: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  name: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  subText: { color: '#8E9CAE', fontSize: 12, marginTop: 3 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  memberPill: {
    backgroundColor: '#162847',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  memberText: { color: '#93C5FD', fontSize: 11, fontWeight: '700' },
  countText: { flex: 1, color: '#8E9CAE', fontSize: 12 },
  lockBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  unlockBtn: {
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  lockBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingTop: 8,
  },
  pageBtn: {
    backgroundColor: '#132440',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  pageBtnDisabled: { opacity: 0.4 },
  pageBtnText: { color: '#CBD5E1', fontSize: 12, fontWeight: '700' },
  pageInfo: { color: '#94A3B8', fontSize: 12.5, fontWeight: '600' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#0E1B31',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderColor: '#1E3356',
    padding: 18,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { color: '#FFFFFF', fontSize: 16.5, fontWeight: '800' },
  infoBox: {
    backgroundColor: '#091324',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    gap: 4,
  },
  detailName: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', marginBottom: 4 },
  detailLine: { color: '#CBD5E1', fontSize: 13 },
  inputLabel: { color: '#CBD5E1', fontSize: 12.5, fontWeight: '700' },
  input: {
    backgroundColor: '#091324',
    borderWidth: 1,
    borderColor: '#1F365B',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#FFFFFF',
    fontSize: 13.5,
  },
  notePassword: { color: '#94A3B8', fontSize: 11.5, fontStyle: 'italic' },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  actionBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#162744',
    gap: 8,
  },
  historyTitle: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  historySub: { color: '#8E9CAE', fontSize: 11.5, marginTop: 2 },
  historyPrice: { color: '#38BDF8', fontSize: 12.5, fontWeight: '700' },
  historyStatus: { color: '#94A3B8', fontSize: 11, marginTop: 2 },
});
