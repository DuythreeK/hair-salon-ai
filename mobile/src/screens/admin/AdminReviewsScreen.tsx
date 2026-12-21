import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { AppIcon } from '../../components/AppIcon';
import { AdminPaginationBar } from '../../components/AdminPaginationBar';
import { useToast } from '../../components/Toast';
import { useCustomDialog } from '../../components/CustomDialog';
import {
  AdminReviewItem,
  AdminReviewsResponse,
  AdminServiceItem,
  AdminStaffItem,
  deleteAdminReviewApi,
  fetchAdminReviewsApi,
  fetchAdminServicesApi,
  fetchAdminStaffsApi,
  toggleAdminReviewVisibilityApi,
} from '../../services/adminApi';

interface AdminReviewsScreenProps {
  onMenuPress?: () => void;
}

const STAR_FILTERS = ['all', '5', '4', '3', '2', '1'];
const PAGE_LIMIT = 10;

export const AdminReviewsScreen: React.FC<AdminReviewsScreenProps> = ({
  onMenuPress,
}) => {
  const toast = useToast();
  const dialog = useCustomDialog();

  const [reviews, setReviews] = useState<AdminReviewItem[]>([]);
  const [stats, setStats] = useState<AdminReviewsResponse['stats'] | null>(null);
  const [staffs, setStaffs] = useState<AdminStaffItem[]>([]);
  const [services, setServices] = useState<AdminServiceItem[]>([]);

  const [starFilter, setStarFilter] = useState('all');
  const [staffFilter, setStaffFilter] = useState('all');
  const [serviceFilter, setServiceFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Tải danh mục nhân viên & dịch vụ 1 lần duy nhất để không gây gọi trùng API đánh giá
  useEffect(() => {
    let mounted = true;
    Promise.all([
      fetchAdminStaffsApi().catch(() => []),
      fetchAdminServicesApi().catch(() => []),
    ]).then(([stList, svcList]) => {
      if (!mounted) return;
      setStaffs(stList);
      setServices(svcList);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    try {
      const revRes = await fetchAdminReviewsApi({
        rating: starFilter === 'all' ? undefined : starFilter,
        staffId: staffFilter === 'all' ? undefined : staffFilter,
        serviceId: serviceFilter === 'all' ? undefined : serviceFilter,
        page,
        limit: PAGE_LIMIT,
      });
      setReviews(revRes.data);
      setStats(revRes.stats);
      setTotal(revRes.total ?? revRes.data.length);
      setTotalPages(revRes.totalPages ?? 1);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải danh sách đánh giá', 'Lỗi');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [starFilter, staffFilter, serviceFilter, page, toast]);

  useEffect(() => {
    setPage(1);
  }, [starFilter, staffFilter, serviceFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleVisibility = (item: AdminReviewItem) => {
    const nextHidden = !item.isHidden;
    dialog.confirm({
      title: nextHidden ? 'Ẩn đánh giá vi phạm' : 'Hiển thị lại đánh giá',
      message: nextHidden
        ? `Ẩn đánh giá của "${item.customerName}" khỏi trang công khai?`
        : `Hiển thị lại đánh giá của "${item.customerName}"?`,
      confirmText: nextHidden ? 'Ẩn đánh giá' : 'Hiển thị lại',
      cancelText: 'Hủy',
      type: nextHidden ? 'warning' : 'info',
      onConfirm: async () => {
        try {
          const res = await toggleAdminReviewVisibilityApi(item.id, nextHidden);
          toast.success(res.message, 'Thành công');
          loadData();
        } catch (err: any) {
          toast.error(err?.message || 'Không thể cập nhật hiển thị', 'Lỗi');
        }
      },
    });
  };

  const handleDelete = (item: AdminReviewItem) => {
    dialog.confirm({
      title: 'Xóa đánh giá vi phạm',
      message: `Xóa vĩnh viễn đánh giá #${item.id} của "${item.customerName}"?`,
      confirmText: 'Xóa vĩnh viễn',
      cancelText: 'Hủy',
      type: 'danger',
      onConfirm: async () => {
        try {
          await deleteAdminReviewApi(item.id);
          toast.success('Đã xóa đánh giá vi phạm.', 'Thành công');
          loadData();
        } catch (err: any) {
          toast.error(err?.message || 'Không thể xóa đánh giá', 'Lỗi');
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
          <Text style={styles.headerTitle}>QUẢN LÝ ĐÁNH GIÁ</Text>
          <Text style={styles.headerSub}>Kiểm duyệt nội dung & thống kê điểm TB</Text>
        </View>
      </View>

      {stats && (
        <View style={styles.statsCard}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>⭐ {stats.avgServiceRating.toFixed(1)}</Text>
            <Text style={styles.statLabel}>TB Dịch vụ</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>⭐ {stats.avgStaffRating.toFixed(1)}</Text>
            <Text style={styles.statLabel}>TB Nhân viên</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>
              {stats.visibleReviews}/{stats.totalReviews}
            </Text>
            <Text style={styles.statLabel}>Đang hiển thị</Text>
          </View>
        </View>
      )}

      <View style={styles.filterBox}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipsRow}>
            {STAR_FILTERS.map((st) => {
              const active = starFilter === st;
              return (
                <TouchableOpacity
                  key={`star-${st}`}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setStarFilter(st)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {st === 'all' ? 'Tất cả sao' : `${st} ⭐`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipsRow}>
            <TouchableOpacity
              style={[styles.chip, staffFilter === 'all' && styles.chipActive]}
              onPress={() => setStaffFilter('all')}
            >
              <Text
                style={[
                  styles.chipText,
                  staffFilter === 'all' && styles.chipTextActive,
                ]}
              >
                Mọi thợ
              </Text>
            </TouchableOpacity>
            {staffs.map((st) => (
              <TouchableOpacity
                key={`st-${st.id}`}
                style={[styles.chip, staffFilter === st.id && styles.chipActive]}
                onPress={() => setStaffFilter(st.id)}
              >
                <Text
                  style={[
                    styles.chipText,
                    staffFilter === st.id && styles.chipTextActive,
                  ]}
                >
                  {st.fullName}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipsRow}>
            <TouchableOpacity
              style={[styles.chip, serviceFilter === 'all' && styles.chipActive]}
              onPress={() => setServiceFilter('all')}
            >
              <Text
                style={[
                  styles.chipText,
                  serviceFilter === 'all' && styles.chipTextActive,
                ]}
              >
                Mọi dịch vụ
              </Text>
            </TouchableOpacity>
            {services.map((sv) => (
              <TouchableOpacity
                key={`sv-${sv.id}`}
                style={[styles.chip, serviceFilter === sv.id && styles.chipActive]}
                onPress={() => setServiceFilter(sv.id)}
              >
                <Text
                  style={[
                    styles.chipText,
                    serviceFilter === sv.id && styles.chipTextActive,
                  ]}
                >
                  {sv.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#38BDF8" />
        </View>
      ) : (
        <FlatList
          data={reviews}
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
              <Text style={styles.emptyText}>Không có đánh giá phù hợp.</Text>
            </View>
          }
          ListFooterComponent={
            <AdminPaginationBar
              page={page}
              totalPages={totalPages}
              total={total}
              limit={PAGE_LIMIT}
              onPageChange={setPage}
            />
          }
          renderItem={({ item }) => (
            <View style={[styles.card, item.isHidden && { opacity: 0.65 }]}>
              <View style={styles.topRow}>
                <Text style={styles.customerName}>{item.customerName}</Text>
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: item.isHidden ? '#EF444422' : '#10B98122' },
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      { color: item.isHidden ? '#F87171' : '#34D399' },
                    ]}
                  >
                    {item.isHidden ? 'Đã ẩn' : 'Công khai'}
                  </Text>
                </View>
              </View>
              <Text style={styles.meta}>
                Dịch vụ: {item.serviceName} ({item.rating}⭐) · Thợ: {item.staffName} ({item.staffRating}⭐)
              </Text>
              {!!item.comment && <Text style={styles.comment}>"{item.comment}"</Text>}
              {item.tags.length > 0 && (
                <Text style={styles.tags}>Tags: {item.tags.join(', ')}</Text>
              )}

              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={[styles.outlineBtn, { borderColor: '#F59E0B66' }]}
                  onPress={() => handleToggleVisibility(item)}
                >
                  <Text style={[styles.outlineBtnText, { color: '#FBBF24' }]}>
                    {item.isHidden ? 'Hiện lại' : 'Ẩn vi phạm'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.outlineBtn, { borderColor: '#EF444466' }]}
                  onPress={() => handleDelete(item)}
                >
                  <Text style={[styles.outlineBtnText, { color: '#F87171' }]}>
                    Xóa đánh giá
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}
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
  statsCard: {
    flexDirection: 'row',
    backgroundColor: '#0A1325',
    margin: 12,
    marginBottom: 0,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#172844',
  },
  statBox: { flex: 1, alignItems: 'center' },
  statValue: { color: '#38BDF8', fontSize: 16, fontWeight: '800' },
  statLabel: { color: '#94A3B8', fontSize: 11, marginTop: 2 },
  filterBox: {
    padding: 12,
    backgroundColor: '#081020',
    borderBottomWidth: 1,
    borderBottomColor: '#172844',
    gap: 8,
  },
  chipsRow: { flexDirection: 'row', gap: 8 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 15,
    backgroundColor: '#0F1C34',
    borderWidth: 1,
    borderColor: '#1E3256',
  },
  chipActive: { backgroundColor: '#0EA5E925', borderColor: '#38BDF8' },
  chipText: { color: '#94A3B8', fontSize: 11.5, fontWeight: '600' },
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
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customerName: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  meta: { color: '#94A3B8', fontSize: 12 },
  comment: { color: '#E2E8F0', fontSize: 13, fontStyle: 'italic', marginTop: 2 },
  tags: { color: '#38BDF8', fontSize: 11.5 },
  cardActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  outlineBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  outlineBtnText: { fontSize: 12, fontWeight: '700' },
});
