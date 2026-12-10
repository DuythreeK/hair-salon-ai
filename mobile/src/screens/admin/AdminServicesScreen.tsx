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
  AdminServiceItem,
  AdminServicePriceHistoryItem,
  createAdminServiceApi,
  fetchAdminServicePriceHistoryApi,
  fetchAdminServicesApi,
  toggleAdminServiceStatusApi,
  updateAdminServiceApi,
} from '../../services/adminApi';

interface AdminServicesScreenProps {
  onMenuPress?: () => void;
}

const CATEGORIES = [
  { key: 'all', label: 'Tất cả' },
  { key: 'cut', label: 'Cắt tóc' },
  { key: 'curl-straighten', label: 'Uốn / Duỗi' },
  { key: 'dye', label: 'Nhuộm' },
  { key: 'treatment', label: 'Phục hồi' },
  { key: 'shampoo', label: 'Gội đầu' },
];

export const AdminServicesScreen: React.FC<AdminServicesScreenProps> = ({
  onMenuPress,
}) => {
  const toast = useToast();
  const dialog = useCustomDialog();

  const [services, setServices] = useState<AdminServiceItem[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<AdminServiceItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('cut');
  const [price, setPrice] = useState('150000');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [priceNote, setPriceNote] = useState('');

  const [historyVisible, setHistoryVisible] = useState(false);
  const [historyServiceName, setHistoryServiceName] = useState('');
  const [priceHistories, setPriceHistories] = useState<AdminServicePriceHistoryItem[]>([]);

  const loadData = useCallback(async () => {
    try {
      const list = await fetchAdminServicesApi({
        search: search.trim() || undefined,
        category: categoryFilter === 'all' ? undefined : categoryFilter,
      });
      setServices(list);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải danh sách dịch vụ', 'Lỗi');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, categoryFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setCategory('cut');
    setPrice('150000');
    setDurationMinutes('45');
    setImageUrl('');
    setDescription('');
    setPriceNote('');
    setModalVisible(true);
  };

  const openEditModal = (item: AdminServiceItem) => {
    setEditing(item);
    setName(item.name);
    setCategory(item.category || 'cut');
    setPrice(String(item.price));
    setDurationMinutes(String(item.durationMinutes));
    setImageUrl(item.imageUrl || '');
    setDescription(item.description || '');
    setPriceNote('');
    setModalVisible(true);
  };

  const openPriceHistory = async (item: AdminServiceItem) => {
    setHistoryServiceName(item.name);
    setPriceHistories([]);
    setHistoryVisible(true);
    try {
      const list = await fetchAdminServicePriceHistoryApi(item.id);
      setPriceHistories(list);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải lịch sử giá', 'Lỗi');
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Vui lòng nhập tên dịch vụ.', 'Thiếu thông tin');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateAdminServiceApi(editing.id, {
          name: name.trim(),
          category,
          price: Number(price) || 0,
          durationMinutes: Number(durationMinutes) || 30,
          imageUrl: imageUrl.trim() || undefined,
          description: description.trim(),
          priceNote: priceNote.trim() || undefined,
        });
        toast.success('Đã cập nhật dịch vụ & lưu lịch sử giá (nếu đổi).', 'Thành công');
      } else {
        await createAdminServiceApi({
          name: name.trim(),
          category,
          price: Number(price) || 0,
          durationMinutes: Number(durationMinutes) || 30,
          imageUrl: imageUrl.trim() || undefined,
          description: description.trim(),
        });
        toast.success('Đã thêm dịch vụ mới.', 'Thành công');
      }
      setModalVisible(false);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể lưu dịch vụ', 'Lỗi');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = (item: AdminServiceItem) => {
    const nextAvailable = !item.isAvailable;
    dialog.confirm({
      title: nextAvailable ? 'Hiển thị dịch vụ' : 'Ẩn dịch vụ',
      message: nextAvailable
        ? `Hiển thị lại dịch vụ "${item.name}"?`
        : `Ẩn dịch vụ "${item.name}" khỏi bảng giá đặt lịch?`,
      confirmText: nextAvailable ? 'Hiển thị' : 'Ẩn dịch vụ',
      cancelText: 'Hủy',
      type: nextAvailable ? 'info' : 'warning',
      onConfirm: async () => {
        try {
          const res = await toggleAdminServiceStatusApi(item.id, nextAvailable);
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
          <Text style={styles.headerTitle}>QUẢN LÝ DỊCH VỤ & GIÁ</Text>
          <Text style={styles.headerSub}>Danh mục, bảng giá & lịch sử thay đổi giá</Text>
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
            placeholder="Tìm theo tên dịch vụ..."
            placeholderTextColor="#64748B"
            value={search}
            onChangeText={setSearch}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipsRow}>
            {CATEGORIES.map((c) => {
              const active = categoryFilter === c.key;
              return (
                <TouchableOpacity
                  key={c.key}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setCategoryFilter(c.key)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {c.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#38BDF8" />
        </View>
      ) : (
        <FlatList
          data={services}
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
              <View style={styles.nameRow}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.price}>{item.price.toLocaleString('vi-VN')}đ</Text>
              </View>
              <Text style={styles.meta}>
                Danh mục: {CATEGORIES.find((c) => c.key === item.category)?.label || item.category} ·{' '}
                {item.durationMinutes} phút ·{' '}
                <Text style={{ color: item.isAvailable ? '#34D399' : '#F87171' }}>
                  {item.isAvailable ? 'Đang mở' : 'Đã ẩn'}
                </Text>
              </Text>
              {!!item.description && (
                <Text style={styles.desc} numberOfLines={2}>
                  {item.description}
                </Text>
              )}

              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.outlineBtn}
                  onPress={() => openEditModal(item)}
                >
                  <Text style={styles.outlineBtnText}>Sửa / Đổi giá</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.outlineBtn, { borderColor: '#A78BFA66' }]}
                  onPress={() => openPriceHistory(item)}
                >
                  <Text style={[styles.outlineBtnText, { color: '#C4B5FD' }]}>
                    Lịch sử giá
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.outlineBtn,
                    { borderColor: item.isAvailable ? '#F59E0B66' : '#10B98166' },
                  ]}
                  onPress={() => handleToggleStatus(item)}
                >
                  <Text
                    style={[
                      styles.outlineBtnText,
                      { color: item.isAvailable ? '#FBBF24' : '#34D399' },
                    ]}
                  >
                    {item.isAvailable ? 'Ẩn' : 'Hiện'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}

      {/* Modal Thêm / Sửa dịch vụ */}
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
                {editing ? 'Cập nhật dịch vụ & giá' : 'Thêm dịch vụ mới'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <AppIcon name="close" size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 480 }}>
              <Text style={styles.label}>Tên dịch vụ *</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="VD: Cắt tóc thiết kế"
                placeholderTextColor="#64748B"
              />

              <Text style={styles.label}>Danh mục</Text>
              <View style={styles.wrapChips}>
                {CATEGORIES.filter((c) => c.key !== 'all').map((c) => (
                  <TouchableOpacity
                    key={c.key}
                    style={[styles.chip, category === c.key && styles.chipActive]}
                    onPress={() => setCategory(c.key)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        category === c.key && styles.chipTextActive,
                      ]}
                    >
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Giá (VNĐ)</Text>
                  <TextInput
                    style={styles.input}
                    value={price}
                    onChangeText={setPrice}
                    keyboardType="numeric"
                    placeholder="150000"
                    placeholderTextColor="#64748B"
                  />
                </View>
                <View style={{ width: 120 }}>
                  <Text style={styles.label}>Thời lượng (phút)</Text>
                  <TextInput
                    style={styles.input}
                    value={durationMinutes}
                    onChangeText={setDurationMinutes}
                    keyboardType="numeric"
                    placeholder="45"
                    placeholderTextColor="#64748B"
                  />
                </View>
              </View>

              {editing && (
                <>
                  <Text style={styles.label}>Lý do thay đổi giá (nếu có)</Text>
                  <TextInput
                    style={styles.input}
                    value={priceNote}
                    onChangeText={setPriceNote}
                    placeholder="VD: Điều chỉnh giá khuyến mãi mùa hè"
                    placeholderTextColor="#64748B"
                  />
                </>
              )}

              <Text style={styles.label}>Ảnh dịch vụ (URL)</Text>
              <TextInput
                style={styles.input}
                value={imageUrl}
                onChangeText={setImageUrl}
                placeholder="https://..."
                placeholderTextColor="#64748B"
              />

              <Text style={styles.label}>Mô tả dịch vụ</Text>
              <TextInput
                style={[styles.input, { height: 70, textAlignVertical: 'top' }]}
                multiline
                value={description}
                onChangeText={setDescription}
                placeholder="Quy trình, sản phẩm sử dụng..."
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
                  {saving ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Thêm dịch vụ'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Lịch sử thay đổi giá */}
      <Modal
        visible={historyVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setHistoryVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Lịch sử giá: {historyServiceName}</Text>
              <TouchableOpacity onPress={() => setHistoryVisible(false)}>
                <AppIcon name="close" size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 360 }}>
              {priceHistories.length === 0 ? (
                <Text style={styles.emptyText}>Chưa có lịch sử thay đổi giá.</Text>
              ) : (
                priceHistories.map((h) => (
                  <View key={h.id} style={styles.historyRow}>
                    <Text style={styles.historyPrice}>
                      {h.oldPrice.toLocaleString('vi-VN')}đ →{' '}
                      <Text style={{ color: '#38BDF8' }}>
                        {h.newPrice.toLocaleString('vi-VN')}đ
                      </Text>
                    </Text>
                    {!!h.note && <Text style={styles.historyNote}>{h.note}</Text>}
                    <Text style={styles.historyDate}>
                      {new Date(h.changedAt).toLocaleString('vi-VN')}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>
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
    gap: 8,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', flex: 1 },
  price: { color: '#38BDF8', fontSize: 15, fontWeight: '800' },
  meta: { color: '#94A3B8', fontSize: 12 },
  desc: { color: '#CBD5E1', fontSize: 12 },
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  outlineBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#38BDF866',
    alignItems: 'center',
  },
  outlineBtnText: { color: '#38BDF8', fontSize: 12, fontWeight: '700' },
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
  modalTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', flex: 1 },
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
  emptyText: { color: '#64748B', textAlign: 'center', paddingVertical: 24 },
  historyRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#172844',
  },
  historyPrice: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  historyNote: { color: '#CBD5E1', fontSize: 12, marginTop: 2 },
  historyDate: { color: '#64748B', fontSize: 11, marginTop: 2 },
});

