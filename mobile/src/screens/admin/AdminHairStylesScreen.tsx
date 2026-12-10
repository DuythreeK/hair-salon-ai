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
  AdminHairStyleItem,
  AdminServiceItem,
  createAdminHairStyleApi,
  fetchAdminHairStylesApi,
  fetchAdminServicesApi,
  toggleAdminHairStyleStatusApi,
  updateAdminHairStyleApi,
} from '../../services/adminApi';

interface AdminHairStylesScreenProps {
  onMenuPress?: () => void;
}

const GENDERS: Array<{ key: 'all' | 'MALE' | 'FEMALE' | 'UNISEX'; label: string }> = [
  { key: 'all', label: 'Tất cả' },
  { key: 'FEMALE', label: 'Nữ' },
  { key: 'MALE', label: 'Nam' },
  { key: 'UNISEX', label: 'Unisex' },
];

const LENGTHS: Array<{ key: 'SHORT' | 'MEDIUM' | 'LONG'; label: string }> = [
  { key: 'SHORT', label: 'Ngắn' },
  { key: 'MEDIUM', label: 'Trung bình' },
  { key: 'LONG', label: 'Dài' },
];

export const AdminHairStylesScreen: React.FC<AdminHairStylesScreenProps> = ({
  onMenuPress,
}) => {
  const toast = useToast();
  const dialog = useCustomDialog();

  const [hairStyles, setHairStyles] = useState<AdminHairStyleItem[]>([]);
  const [services, setServices] = useState<AdminServiceItem[]>([]);
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'all' | 'MALE' | 'FEMALE' | 'UNISEX'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<AdminHairStyleItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [genderCategory, setGenderCategory] = useState<'MALE' | 'FEMALE' | 'UNISEX'>('FEMALE');
  const [lengthCategory, setLengthCategory] = useState<'SHORT' | 'MEDIUM' | 'LONG'>('MEDIUM');
  const [styleType, setStyleType] = useState('Hiện đại');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [relatedServiceIds, setRelatedServiceIds] = useState<string[]>([]);

  const loadData = useCallback(async () => {
    try {
      const [hsList, svcList] = await Promise.all([
        fetchAdminHairStylesApi({
          search: search.trim() || undefined,
          genderCategory: genderFilter === 'all' ? undefined : genderFilter,
        }),
        fetchAdminServicesApi(),
      ]);
      setHairStyles(hsList);
      setServices(svcList);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải danh sách kiểu tóc', 'Lỗi');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, genderFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setGenderCategory('FEMALE');
    setLengthCategory('MEDIUM');
    setStyleType('Hiện đại');
    setImageUrl('');
    setDescription('');
    setRelatedServiceIds([]);
    setModalVisible(true);
  };

  const openEditModal = (item: AdminHairStyleItem) => {
    setEditing(item);
    setName(item.name);
    setGenderCategory(item.genderCategory || 'FEMALE');
    setLengthCategory((item.lengthCategory as any) || 'MEDIUM');
    setStyleType(item.styleType || 'Hiện đại');
    setImageUrl(item.imageUrl || '');
    setDescription(item.description || '');
    setRelatedServiceIds(item.relatedServiceIds || []);
    setModalVisible(true);
  };

  const toggleRelatedService = (svcId: string) => {
    setRelatedServiceIds((prev) =>
      prev.includes(svcId) ? prev.filter((id) => id !== svcId) : [...prev, svcId],
    );
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Vui lòng nhập tên kiểu tóc.', 'Thiếu thông tin');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        genderCategory,
        lengthCategory,
        styleType: styleType.trim() || 'Hiện đại',
        imageUrl: imageUrl.trim() || undefined,
        description: description.trim(),
        relatedServiceIds,
      };
      if (editing) {
        await updateAdminHairStyleApi(editing.id, payload);
        toast.success('Đã cập nhật kiểu tóc.', 'Thành công');
      } else {
        await createAdminHairStyleApi(payload);
        toast.success('Đã thêm kiểu tóc mới (sẵn sàng cho AI thử tóc).', 'Thành công');
      }
      setModalVisible(false);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể lưu kiểu tóc', 'Lỗi');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = (item: AdminHairStyleItem) => {
    const nextActive = !item.isActive;
    dialog.confirm({
      title: nextActive ? 'Hiển thị kiểu tóc' : 'Ẩn kiểu tóc',
      message: nextActive
        ? `Hiển thị lại kiểu tóc "${item.name}" cho khách hàng và AI thử tóc?`
        : `Ẩn kiểu tóc "${item.name}" khỏi danh sách?`,
      confirmText: nextActive ? 'Hiển thị' : 'Ẩn kiểu tóc',
      cancelText: 'Hủy',
      type: nextActive ? 'info' : 'warning',
      onConfirm: async () => {
        try {
          const res = await toggleAdminHairStyleStatusApi(item.id, nextActive);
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
          <Text style={styles.headerTitle}>QUẢN LÝ KIỂU TÓC</Text>
          <Text style={styles.headerSub}>Mẫu tóc, ảnh AI thử kiểu & dịch vụ liên quan</Text>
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
            placeholder="Tìm theo tên kiểu tóc, mô tả, loại..."
            placeholderTextColor="#64748B"
            value={search}
            onChangeText={setSearch}
          />
        </View>
        <View style={styles.chipsRow}>
          {GENDERS.map((g) => {
            const active = genderFilter === g.key;
            return (
              <TouchableOpacity
                key={g.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setGenderFilter(g.key)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {g.label}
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
          data={hairStyles}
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
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardRow}>
                <Image source={{ uri: item.imageUrl }} style={styles.thumb} />
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name}>{item.name}</Text>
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
                        {item.isActive ? 'Hiển thị' : 'Đã ẩn'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.meta}>
                    {item.genderCategory === 'MALE'
                      ? 'Nam'
                      : item.genderCategory === 'FEMALE'
                        ? 'Nữ'
                        : 'Unisex'}{' '}
                    · Độ dài: {item.lengthCategory} · Loại: {item.styleType}
                  </Text>
                  {!!item.description && (
                    <Text style={styles.desc} numberOfLines={2}>
                      {item.description}
                    </Text>
                  )}
                  {item.relatedServiceNames && item.relatedServiceNames.length > 0 && (
                    <Text style={styles.linkedSvc} numberOfLines={1}>
                      Dịch vụ: {item.relatedServiceNames.join(', ')}
                    </Text>
                  )}
                </View>
              </View>

              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.outlineBtn}
                  onPress={() => openEditModal(item)}
                >
                  <Text style={styles.outlineBtnText}>Sửa & Gắn dịch vụ</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.outlineBtn,
                    { borderColor: item.isActive ? '#F59E0B66' : '#10B98166' },
                  ]}
                  onPress={() => handleToggleStatus(item)}
                >
                  <Text
                    style={[
                      styles.outlineBtnText,
                      { color: item.isActive ? '#FBBF24' : '#34D399' },
                    ]}
                  >
                    {item.isActive ? 'Ẩn kiểu tóc' : 'Hiện lại'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}

      {/* Modal Thêm / Sửa kiểu tóc */}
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
                {editing ? 'Cập nhật kiểu tóc' : 'Thêm kiểu tóc mới'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <AppIcon name="close" size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 500 }}>
              <Text style={styles.label}>Tên kiểu tóc *</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="VD: Layer nữ mái bay"
                placeholderTextColor="#64748B"
              />

              <Text style={styles.label}>Giới tính</Text>
              <View style={styles.chipsRow}>
                {(['FEMALE', 'MALE', 'UNISEX'] as const).map((g) => (
                  <TouchableOpacity
                    key={g}
                    style={[styles.chip, genderCategory === g && styles.chipActive]}
                    onPress={() => setGenderCategory(g)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        genderCategory === g && styles.chipTextActive,
                      ]}
                    >
                      {g === 'FEMALE' ? 'Nữ' : g === 'MALE' ? 'Nam' : 'Unisex'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Độ dài tóc</Text>
              <View style={styles.chipsRow}>
                {LENGTHS.map((l) => (
                  <TouchableOpacity
                    key={l.key}
                    style={[
                      styles.chip,
                      lengthCategory === l.key && styles.chipActive,
                    ]}
                    onPress={() => setLengthCategory(l.key)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        lengthCategory === l.key && styles.chipTextActive,
                      ]}
                    >
                      {l.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Loại / Phong cách</Text>
              <TextInput
                style={styles.input}
                value={styleType}
                onChangeText={setStyleType}
                placeholder="Hàn Quốc, Cá tính, Công sở..."
                placeholderTextColor="#64748B"
              />

              <Text style={styles.label}>URL Ảnh mẫu (dùng cho AI thử kiểu tóc)</Text>
              <TextInput
                style={styles.input}
                value={imageUrl}
                onChangeText={setImageUrl}
                placeholder="https://..."
                placeholderTextColor="#64748B"
              />

              <Text style={styles.label}>Mô tả chi tiết</Text>
              <TextInput
                style={[styles.input, { height: 70, textAlignVertical: 'top' }]}
                multiline
                value={description}
                onChangeText={setDescription}
                placeholder="Phù hợp dáng mặt, cách chăm sóc..."
                placeholderTextColor="#64748B"
              />

              <Text style={styles.label}>Gắn dịch vụ liên quan</Text>
              <View style={styles.wrapChips}>
                {services.map((svc) => {
                  const selected = relatedServiceIds.includes(svc.id);
                  return (
                    <TouchableOpacity
                      key={svc.id}
                      style={[styles.chip, selected && styles.chipActive]}
                      onPress={() => toggleRelatedService(svc.id)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextActive,
                        ]}
                      >
                        {selected ? '✓ ' : ''}
                        {svc.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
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
                  {saving ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Thêm kiểu tóc'}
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
  chipsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  wrapChips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 },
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
  card: {
    backgroundColor: '#0A1325',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#172844',
    gap: 12,
  },
  cardRow: { flexDirection: 'row', gap: 12 },
  thumb: { width: 64, height: 64, borderRadius: 12, backgroundColor: '#172844' },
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
  desc: { color: '#CBD5E1', fontSize: 12, marginTop: 4 },
  linkedSvc: { color: '#38BDF8', fontSize: 11.5, marginTop: 4 },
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
