import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { AppIcon } from '../../components/AppIcon';
import { useToast } from '../../components/Toast';
import { useCustomDialog } from '../../components/CustomDialog';
import {
  AdminStaffOption,
  AdminWorkScheduleItem,
  WorkScheduleStatusType,
  createAdminWorkScheduleApi,
  deleteAdminWorkScheduleApi,
  fetchAdminStaffOptions,
  fetchAdminWorkSchedulesApi,
  updateAdminWorkScheduleApi,
} from '../../services/adminApi';

interface AdminWorkSchedulesScreenProps {
  onMenuPress?: () => void;
}

const STATUS_META: Record<
  WorkScheduleStatusType,
  { label: string; color: string; bg: string }
> = {
  AVAILABLE: {
    label: 'Ca làm việc',
    color: '#34D399',
    bg: 'rgba(52, 211, 153, 0.14)',
  },
  BUSY: {
    label: 'Giờ nghỉ / Bận',
    color: '#FBBF24',
    bg: 'rgba(251, 191, 36, 0.14)',
  },
  OFF: {
    label: 'Nghỉ cả ngày',
    color: '#F87171',
    bg: 'rgba(248, 113, 113, 0.16)',
  },
};

const getTodayStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export const AdminWorkSchedulesScreen: React.FC<
  AdminWorkSchedulesScreenProps
> = ({ onMenuPress }) => {
  const toast = useToast();
  const dialog = useCustomDialog();

  const [staffs, setStaffs] = useState<AdminStaffOption[]>([]);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('all');
  const [schedules, setSchedules] = useState<AdminWorkScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Add / Edit modal
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<AdminWorkScheduleItem | null>(
    null,
  );
  const [formStaffId, setFormStaffId] = useState<string>('');
  const [formDate, setFormDate] = useState<string>(getTodayStr());
  const [formStart, setFormStart] = useState<string>('08:00');
  const [formEnd, setFormEnd] = useState<string>('17:00');
  const [formStatus, setFormStatus] =
    useState<WorkScheduleStatusType>('AVAILABLE');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchAdminStaffOptions()
      .then((list) => {
        setStaffs(list);
        if (list.length > 0) setFormStaffId(list[0].id);
      })
      .catch(() => {});
  }, []);

  const loadSchedules = useCallback(async () => {
    try {
      const data = await fetchAdminWorkSchedulesApi({
        staffId: selectedStaffId,
      });
      setSchedules(data);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải lịch làm việc', 'Lỗi');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedStaffId, toast]);

  useEffect(() => {
    setLoading(true);
    loadSchedules();
  }, [loadSchedules]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormStaffId(
      selectedStaffId !== 'all' ? selectedStaffId : staffs[0]?.id || '1',
    );
    setFormDate(getTodayStr());
    setFormStart('08:00');
    setFormEnd('17:00');
    setFormStatus('AVAILABLE');
    setModalVisible(true);
  };

  const openEditModal = (item: AdminWorkScheduleItem) => {
    setEditingItem(item);
    setFormStaffId(item.staffId);
    setFormDate(item.workDate);
    setFormStart(item.startTime);
    setFormEnd(item.endTime);
    setFormStatus(item.status);
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!formStaffId || !/^\d{4}-\d{2}-\d{2}$/.test(formDate.trim())) {
      toast.warning('Ngày làm việc cần đúng định dạng YYYY-MM-DD.', 'Sai định dạng');
      return;
    }
    setSaving(true);
    try {
      if (editingItem) {
        await updateAdminWorkScheduleApi(editingItem.id, {
          workDate: formDate.trim(),
          startTime: formStart.trim(),
          endTime: formEnd.trim(),
          status: formStatus,
        });
        toast.success('Đã cập nhật lịch làm việc.', 'Thành công');
      } else {
        await createAdminWorkScheduleApi({
          staffId: formStaffId,
          workDate: formDate.trim(),
          startTime: formStart.trim(),
          endTime: formEnd.trim(),
          status: formStatus,
        });
        toast.success('Đã thêm lịch làm việc cho nhân viên.', 'Thành công');
      }
      setModalVisible(false);
      loadSchedules();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể lưu lịch làm việc', 'Xung đột lịch');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: AdminWorkScheduleItem) => {
    dialog.confirm({
      title: 'Xóa lịch làm việc',
      message: `Xóa lịch ngày ${item.workDate} (${item.startTime} - ${item.endTime}) của ${item.staffName}?`,
      type: 'danger',
      confirmText: 'Xóa',
      cancelText: 'Hủy',
      onConfirm: async () => {
        try {
          await deleteAdminWorkScheduleApi(item.id);
          toast.success('Đã xóa lịch làm việc.', 'Thành công');
          loadSchedules();
        } catch (err: any) {
          toast.error(err?.message || 'Xóa thất bại', 'Lỗi');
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
          <Text style={styles.headerTitle}>LỊCH LÀM VIỆC NHÂN VIÊN</Text>
          <Text style={styles.headerSub}>Ca làm, ngày nghỉ & giờ nghỉ</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={openCreateModal}>
          <Text style={styles.addBtnText}>+ Thêm</Text>
        </TouchableOpacity>
      </View>

      {/* Staff Selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.staffBar}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
      >
        <TouchableOpacity
          style={[styles.chip, selectedStaffId === 'all' && styles.chipActive]}
          onPress={() => setSelectedStaffId('all')}
        >
          <Text
            style={[
              styles.chipText,
              selectedStaffId === 'all' && styles.chipTextActive,
            ]}
          >
            Tất cả NV
          </Text>
        </TouchableOpacity>
        {staffs.map((st) => {
          const active = selectedStaffId === st.id;
          return (
            <TouchableOpacity
              key={st.id}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setSelectedStaffId(st.id)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {st.fullName}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading && schedules.length === 0 ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#38BDF8" />
        </View>
      ) : (
        <FlatList
          data={schedules}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadSchedules();
              }}
              tintColor="#38BDF8"
            />
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              Chưa có ca làm việc hoặc lịch nghỉ nào được thiết lập. Bấm "+ Thêm" để tạo mới.
            </Text>
          }
          renderItem={({ item }) => {
            const meta = STATUS_META[item.status] || STATUS_META.AVAILABLE;
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.staffName}>{item.staffName}</Text>
                    <Text style={styles.dateText}>
                      Ngày {item.workDate} ·{' '}
                      {item.status === 'OFF'
                        ? 'Cả ngày'
                        : `${item.startTime} - ${item.endTime}`}
                    </Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.badgeText, { color: meta.color }]}>
                      {meta.label}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={styles.editBtn}
                    onPress={() => openEditModal(item)}
                  >
                    <Text style={styles.editBtnText}>Chỉnh sửa</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.delBtn}
                    onPress={() => handleDelete(item)}
                  >
                    <Text style={styles.delBtnText}>Xóa</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Create / Edit Schedule Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingItem ? 'Cập nhật lịch làm việc' : 'Thêm lịch làm việc'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <AppIcon name="close" size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ gap: 10 }}>
              {!editingItem && (
                <>
                  <Text style={styles.inputLabel}>Chọn nhân viên</Text>
                  <View style={styles.wrapRow}>
                    {staffs.map((st) => (
                      <TouchableOpacity
                        key={st.id}
                        style={[
                          styles.chip,
                          formStaffId === st.id && styles.chipActive,
                        ]}
                        onPress={() => setFormStaffId(st.id)}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            formStaffId === st.id && styles.chipTextActive,
                          ]}
                        >
                          {st.fullName}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}

              <Text style={styles.inputLabel}>Loại lịch</Text>
              <View style={styles.wrapRow}>
                {(['AVAILABLE', 'BUSY', 'OFF'] as WorkScheduleStatusType[]).map(
                  (st) => (
                    <TouchableOpacity
                      key={st}
                      style={[
                        styles.chip,
                        formStatus === st && styles.chipActive,
                      ]}
                      onPress={() => setFormStatus(st)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          formStatus === st && styles.chipTextActive,
                        ]}
                      >
                        {STATUS_META[st].label}
                      </Text>
                    </TouchableOpacity>
                  ),
                )}
              </View>

              <Text style={styles.inputLabel}>Ngày (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                value={formDate}
                onChangeText={setFormDate}
                placeholder="2026-12-08"
                placeholderTextColor="#64748B"
              />

              {formStatus !== 'OFF' && (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={styles.inputLabel}>Giờ bắt đầu (HH:mm)</Text>
                    <TextInput
                      style={styles.input}
                      value={formStart}
                      onChangeText={setFormStart}
                      placeholder="08:00"
                      placeholderTextColor="#64748B"
                    />
                  </View>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={styles.inputLabel}>Giờ kết thúc (HH:mm)</Text>
                    <TextInput
                      style={styles.input}
                      value={formEnd}
                      onChangeText={setFormEnd}
                      placeholder="17:00"
                      placeholderTextColor="#64748B"
                    />
                  </View>
                </View>
              )}

              <Text style={styles.hintText}>
                * Hệ thống tự động kiểm tra và chặn nếu lịch nghỉ trùng với lịch hẹn đã đặt của khách.
              </Text>

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSave}
                disabled={saving}
              >
                <Text style={styles.saveBtnText}>
                  {saving ? 'Đang lưu...' : 'Lưu lịch làm việc'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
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
  headerTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  headerSub: { color: '#8E9CAE', fontSize: 11.5, marginTop: 2 },
  addBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  staffBar: { maxHeight: 52, paddingVertical: 10 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#101D33',
    borderWidth: 1,
    borderColor: '#1C3052',
  },
  chipActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.18)',
    borderColor: '#38BDF8',
  },
  chipText: { color: '#8E9CAE', fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 16, paddingBottom: 32, gap: 10 },
  emptyText: { color: '#64748B', textAlign: 'center', paddingVertical: 28, fontSize: 13 },
  card: {
    backgroundColor: '#0E1B31',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1B2E4E',
    padding: 14,
    gap: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  staffName: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  dateText: { color: '#94A3B8', fontSize: 12.5, marginTop: 3 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeText: { fontSize: 11.5, fontWeight: '700' },
  cardActions: { flexDirection: 'row', gap: 8 },
  editBtn: {
    flex: 1,
    backgroundColor: '#162847',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  editBtnText: { color: '#93C5FD', fontSize: 12.5, fontWeight: '700' },
  delBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignItems: 'center',
  },
  delBtnText: { color: '#F87171', fontSize: 12.5, fontWeight: '700' },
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
  inputLabel: { color: '#CBD5E1', fontSize: 12.5, fontWeight: '700' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
  hintText: { color: '#94A3B8', fontSize: 11.5, fontStyle: 'italic' },
  saveBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});
