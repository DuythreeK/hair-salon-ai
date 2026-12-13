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
  Image,
} from 'react-native';
import { AppIcon } from '../../components/AppIcon';
import { useToast } from '../../components/Toast';
import { useCustomDialog } from '../../components/CustomDialog';
import {
  AdminStaffItem,
  createAdminStaffApi,
  fetchAdminStaffsApi,
  toggleAdminStaffStatusApi,
  updateAdminStaffApi,
} from '../../services/adminApi';

interface AdminStaffsScreenProps {
  onMenuPress?: () => void;
}

const STATUS_FILTERS = [
  { key: 'all', label: 'Tất cả' },
  { key: '1', label: 'Đang làm' },
  { key: '0', label: 'Đã ẩn' },
];

export const AdminStaffsScreen: React.FC<AdminStaffsScreenProps> = ({
  onMenuPress,
}) => {
  const toast = useToast();
  const dialog = useCustomDialog();

  const [staffs, setStaffs] = useState<AdminStaffItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingStaff, setEditingStaff] = useState<AdminStaffItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('123456');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [title, setTitle] = useState('Stylist chính');
  const [experienceYears, setExperienceYears] = useState('2');
  const [specialty, setSpecialty] = useState('');
  const [certificates, setCertificates] = useState('');
  const [bio, setBio] = useState('');

  const loadData = useCallback(async () => {
    try {
      const data = await fetchAdminStaffsApi({
        search: search.trim() || undefined,
        isActive: statusFilter === 'all' ? undefined : statusFilter,
      });
      setStaffs(data);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải danh sách nhân viên', 'Lỗi');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, statusFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingStaff(null);
    setFullName('');
    setEmail('');
    setPhoneNumber('');
    setPassword('123456');
    setAvatarUrl('');
    setTitle('Stylist chính');
    setExperienceYears('2');
    setSpecialty('');
    setCertificates('');
    setBio('');
    setModalVisible(true);
  };

  const openEditModal = (item: AdminStaffItem) => {
    setEditingStaff(item);
    setFullName(item.fullName);
    setEmail(item.email);
    setPhoneNumber(item.phoneNumber);
    setPassword('');
    setAvatarUrl(item.avatarUrl || '');
    setTitle(item.title || 'Stylist');
    setExperienceYears(String(item.experienceYears || 0));
    setSpecialty(item.specialty || '');
    setCertificates(item.certificates || '');
    setBio(item.bio || '');
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!fullName.trim() || !phoneNumber.trim() || (!editingStaff && !email.trim())) {
      toast.error('Vui lòng nhập đầy đủ họ tên, email và SĐT.', 'Thiếu thông tin');
      return;
    }

    setSaving(true);
    try {
      if (editingStaff) {
        await updateAdminStaffApi(editingStaff.id, {
          fullName: fullName.trim(),
          phoneNumber: phoneNumber.trim(),
          avatarUrl: avatarUrl.trim() || undefined,
          title: title.trim(),
          experienceYears: Number(experienceYears) || 0,
          specialty: specialty.trim(),
          certificates: certificates.trim(),
          bio: bio.trim(),
        });
        toast.success('Đã cập nhật thông tin nhân viên.', 'Thành công');
      } else {
        await createAdminStaffApi({
          fullName: fullName.trim(),
          email: email.trim(),
          phoneNumber: phoneNumber.trim(),
          password: password.trim() || '123456',
          avatarUrl: avatarUrl.trim() || undefined,
          title: title.trim(),
          experienceYears: Number(experienceYears) || 0,
          specialty: specialty.trim(),
          certificates: certificates.trim(),
          bio: bio.trim(),
        });
        toast.success('Đã tạo tài khoản và hồ sơ nhân viên mới.', 'Thành công');
      }
      setModalVisible(false);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể lưu thông tin nhân viên', 'Lỗi');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = (item: AdminStaffItem) => {
    const nextActive = !item.isActive;
    dialog.confirm({
      title: nextActive ? 'Hiển thị nhân viên' : 'Ẩn nhân viên',
      message: nextActive
        ? `Hiển thị lại nhân viên "${item.fullName}" để nhận lịch đặt?`
        : `Ẩn nhân viên "${item.fullName}" khỏi danh sách đặt lịch của khách?`,
      confirmText: nextActive ? 'Hiển thị' : 'Ẩn nhân viên',
      cancelText: 'Hủy',
      type: nextActive ? 'info' : 'warning',
      onConfirm: async () => {
        try {
          const res = await toggleAdminStaffStatusApi(item.id, nextActive);
          toast.success(res.message, 'Thành công');
          loadData();
        } catch (err: any) {
          toast.error(err?.message || 'Không thể cập nhật trạng thái', 'Lỗi');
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
          <Text style={styles.headerTitle}>QUẢN LÝ NHÂN VIÊN</Text>
          <Text style={styles.headerSub}>Hồ sơ, tài khoản & chứng chỉ chuyên môn</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={openCreateModal}>
          <Text style={styles.addBtnText}>+ Thêm</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterBox}>
        <View style={styles.searchRow}>
          <AppIcon name="search" size={16} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm theo tên, chức danh, chuyên môn, SĐT..."
            placeholderTextColor="#64748B"
            value={search}
            onChangeText={setSearch}
          />
        </View>
        <View style={styles.chipsRow}>
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setStatusFilter(f.key)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#38BDF8" />
        </View>
      ) : (
        <FlatList
          data={staffs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData();
              }}
              tintColor="#38BDF8"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>Chưa có nhân viên phù hợp.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardRow}>
                {item.avatarUrl ? (
                  <Image source={{ uri: item.avatarUrl }} style={styles.avatarImg} />
                ) : (
                  <View style={styles.avatarFallback}>
                    <Text style={styles.avatarLetter}>
                      {item.fullName.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name}>{item.fullName}</Text>
                    <View
                      style={[
                        styles.badge,
                        { backgroundColor: item.isActive ? '#10B98122' : '#EF444422' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.badgeText,
                          { color: item.isActive ? '#34D399' : '#F87171' },
                        ]}
                      >
                        {item.isActive ? 'Đang làm' : 'Đã ẩn'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.meta}>
                    {item.title} · {item.experienceYears} năm KN · ⭐ {item.ratingAvg.toFixed(1)}
                  </Text>
                  <Text style={styles.meta}>
                    {item.phoneNumber} · {item.email}
                  </Text>
                  {!!item.specialty && (
                    <Text style={styles.specialtyText} numberOfLines={1}>
                      Chuyên môn: {item.specialty}
                    </Text>
                  )}
                  {!!item.certificates && (
                    <Text style={styles.certText} numberOfLines={1}>
                      Chứng chỉ: {item.certificates}
                    </Text>
                  )}
                </View>
              </View>

              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.outlineBtn}
                  onPress={() => openEditModal(item)}
                >
                  <Text style={styles.outlineBtnText}>Sửa hồ sơ</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.outlineBtn,
                    {
                      borderColor: item.isActive ? '#F59E0B66' : '#10B98166',
                    },
                  ]}
                  onPress={() => handleToggleStatus(item)}
                >
                  <Text
                    style={[
                      styles.outlineBtnText,
                      { color: item.isActive ? '#FBBF24' : '#34D399' },
                    ]}
                  >
                    {item.isActive ? 'Ẩn nhân viên' : 'Hiện lại'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}

      {/* Modal Thêm / Sửa nhân viên */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingStaff ? 'Cập nhật nhân viên' : 'Thêm nhân viên & Tạo tài khoản'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <AppIcon name="close" size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 500 }}>
              <Text style={styles.label}>Họ và tên *</Text>
              <TextInput
                style={styles.input}
                value={fullName}
                onChangeText={setFullName}
                placeholder="VD: Nguyễn Minh Tuấn"
                placeholderTextColor="#64748B"
              />

              {!editingStaff && (
                <>
                  <Text style={styles.label}>Email đăng nhập *</Text>
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    placeholder="stylist@salon.com"
                    placeholderTextColor="#64748B"
                  />
                  <Text style={styles.label}>Mật khẩu khởi tạo</Text>
                  <TextInput
                    style={styles.input}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Mặc định 123456"
                    placeholderTextColor="#64748B"
                  />
                </>
              )}

              <Text style={styles.label}>Số điện thoại *</Text>
              <TextInput
                style={styles.input}
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                keyboardType="phone-pad"
                placeholder="0901234567"
                placeholderTextColor="#64748B"
              />

              <Text style={styles.label}>Ảnh đại diện (URL)</Text>
              <TextInput
                style={styles.input}
                value={avatarUrl}
                onChangeText={setAvatarUrl}
                placeholder="https://..."
                placeholderTextColor="#64748B"
              />

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Chức danh</Text>
                  <TextInput
                    style={styles.input}
                    value={title}
                    onChangeText={setTitle}
                    placeholder="Master Stylist"
                    placeholderTextColor="#64748B"
                  />
                </View>
                <View style={{ width: 110 }}>
                  <Text style={styles.label}>Kinh nghiệm (năm)</Text>
                  <TextInput
                    style={styles.input}
                    value={experienceYears}
                    onChangeText={setExperienceYears}
                    keyboardType="numeric"
                    placeholder="3"
                    placeholderTextColor="#64748B"
                  />
                </View>
              </View>

              <Text style={styles.label}>Chuyên môn nổi bật</Text>
              <TextInput
                style={styles.input}
                value={specialty}
                onChangeText={setSpecialty}
                placeholder="Cắt Layer, Uốn sóng lơi, Nhuộm Balayage..."
                placeholderTextColor="#64748B"
              />

              <Text style={styles.label}>Chứng chỉ / Bằng cấp</Text>
              <TextInput
                style={styles.input}
                value={certificates}
                onChangeText={setCertificates}
                placeholder="Chứng chỉ Vidal Sassoon, Tony&Guy..."
                placeholderTextColor="#64748B"
              />

              <Text style={styles.label}>Giới thiệu bản thân</Text>
              <TextInput
                style={[styles.input, { height: 74, textAlignVertical: 'top' }]}
                multiline
                value={bio}
                onChangeText={setBio}
                placeholder="Kinh nghiệm phục vụ khách hàng..."
                placeholderTextColor="#64748B"
              />
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSave}
                disabled={saving}
              >
                <Text style={styles.saveBtnText}>
                  {saving ? 'Đang lưu...' : editingStaff ? 'Lưu thay đổi' : 'Tạo nhân viên'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050B17' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 14,
    backgroundColor: '#0A1325',
    borderBottomWidth: 1,
    borderBottomColor: '#172844',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#111F38',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { flex: 1, marginLeft: 12 },
  headerTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  headerSub: { color: '#94A3B8', fontSize: 11.5, marginTop: 2 },
  addBtn: {
    backgroundColor: '#0EA5E9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  filterBox: {
    padding: 12,
    backgroundColor: '#081020',
    borderBottomWidth: 1,
    borderBottomColor: '#172844',
    gap: 10,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F1C34',
    borderRadius: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#1E3256',
    gap: 8,
  },
  searchInput: { flex: 1, color: '#FFFFFF', fontSize: 13.5, paddingVertical: 9 },
  chipsRow: { flexDirection: 'row', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#0F1C34',
    borderWidth: 1,
    borderColor: '#1E3256',
  },
  chipActive: { backgroundColor: '#0EA5E925', borderColor: '#38BDF8' },
  chipText: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#38BDF8' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 14, gap: 12 },
  emptyBox: { padding: 40, alignItems: 'center' },
  emptyText: { color: '#64748B', fontSize: 14 },
  card: {
    backgroundColor: '#0A1325',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#172844',
    gap: 12,
  },
  cardRow: { flexDirection: 'row', gap: 12 },
  avatarImg: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#172844' },
  avatarFallback: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#1D4ED8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { color: '#FFFFFF', fontSize: 19, fontWeight: '800' },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  meta: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  specialtyText: { color: '#38BDF8', fontSize: 12, marginTop: 4 },
  certText: { color: '#FBBF24', fontSize: 11.5, marginTop: 2 },
  cardActions: { flexDirection: 'row', gap: 10 },
  outlineBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#38BDF866',
    alignItems: 'center',
  },
  outlineBtnText: { color: '#38BDF8', fontSize: 12.5, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#0B1528',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    borderTopWidth: 1,
    borderColor: '#1E3256',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  label: {
    color: '#CBD5E1',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 10,
    marginBottom: 5,
  },
  input: {
    backgroundColor: '#0F1C34',
    borderWidth: 1,
    borderColor: '#1E3256',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#FFFFFF',
    fontSize: 13.5,
  },
  twoCol: { flexDirection: 'row', gap: 10 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#172844',
    alignItems: 'center',
  },
  cancelBtnText: { color: '#CBD5E1', fontWeight: '700' },
  saveBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#0EA5E9',
    alignItems: 'center',
  },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700' },
});

