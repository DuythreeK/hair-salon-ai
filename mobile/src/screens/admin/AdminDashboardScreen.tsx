import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { AppIcon } from '../../components/AppIcon';
import { StaffAvatar } from '../../components/StaffAvatar';
import {
  AdminDashboardStats,
  fetchAdminDashboardStatsApi,
} from '../../services/adminApi';
import { useToast } from '../../components/Toast';

interface AdminDashboardScreenProps {
  onMenuPress?: () => void;
  onExitAdmin?: () => void;
}

const RANGES: Array<{ key: 'today' | 'week' | 'month' | 'all'; label: string }> = [
  { key: 'today', label: 'Hôm nay' },
  { key: 'week', label: '7 ngày' },
  { key: 'month', label: '30 ngày' },
  { key: 'all', label: 'Tất cả' },
];

const formatVnd = (n: number): string =>
  `${Math.round(n || 0).toLocaleString('vi-VN')}đ`;

const formatShortVnd = (n: number): string => {
  if (!n) return '0đ';
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}K`;
  return `${n}đ`;
};

export const AdminDashboardScreen: React.FC<AdminDashboardScreenProps> = ({
  onMenuPress,
  onExitAdmin,
}) => {
  const toast = useToast();
  const [range, setRange] = useState<'today' | 'week' | 'month' | 'all'>('month');
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const data = await fetchAdminDashboardStatsApi(range);
      setStats(data);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải thống kê', 'Lỗi');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [range, toast]);

  useEffect(() => {
    setLoading(true);
    loadStats();
  }, [loadStats]);

  const maxBarAmount = Math.max(
    1,
    ...(stats?.revenueSeries || []).map((b) => b.amount),
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={onMenuPress}>
          <AppIcon name="menu" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>QUẢN TRỊ SALON</Text>
          <Text style={styles.headerSub}>Doanh thu & Thống kê hoạt động</Text>
        </View>
        {onExitAdmin ? (
          <TouchableOpacity style={styles.exitBtn} onPress={onExitAdmin}>
            <Text style={styles.exitBtnText}>Khách</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 38 }} />
        )}
      </View>

      {/* Range Filter Tabs */}
      <View style={styles.rangeRow}>
        {RANGES.map((r) => {
          const active = range === r.key;
          return (
            <TouchableOpacity
              key={r.key}
              style={[styles.rangeChip, active && styles.rangeChipActive]}
              onPress={() => setRange(r.key)}
            >
              <Text
                style={[
                  styles.rangeChipText,
                  active && styles.rangeChipTextActive,
                ]}
              >
                {r.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading && !stats ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#38BDF8" />
          <Text style={styles.mutedText}>Đang tổng hợp số liệu từ CSDL...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadStats();
              }}
              tintColor="#38BDF8"
            />
          }
        >
          {/* KPI Grid */}
          <View style={styles.kpiGrid}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Doanh thu đã thu</Text>
              <Text style={[styles.kpiValue, { color: '#34D399' }]}>
                {formatVnd(stats?.totalRevenue || 0)}
              </Text>
              <Text style={styles.kpiSub}>
                {stats?.paidInvoicesCount || 0} hóa đơn đã thanh toán
              </Text>
            </View>

            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Chờ thanh toán</Text>
              <Text style={[styles.kpiValue, { color: '#FBBF24' }]}>
                {formatVnd(stats?.unpaidRevenue || 0)}
              </Text>
              <Text style={styles.kpiSub}>
                {stats?.unpaidInvoicesCount || 0} hóa đơn chưa thu
              </Text>
            </View>

            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Tổng lịch hẹn</Text>
              <Text style={[styles.kpiValue, { color: '#38BDF8' }]}>
                {stats?.appointments.total || 0}
              </Text>
              <Text style={styles.kpiSub}>
                Hoàn thành: {stats?.appointments.completed || 0} · Hủy/Vắng:{' '}
                {stats?.appointments.cancelAndNoShowRate || 0}%
              </Text>
            </View>

            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Khách hàng</Text>
              <Text style={[styles.kpiValue, { color: '#A78BFA' }]}>
                {stats?.customers.total || 0}
              </Text>
              <Text style={styles.kpiSub}>
                +{stats?.customers.newInRange || 0} khách mới trong kỳ
              </Text>
            </View>
          </View>

          {/* Revenue Bar Chart */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Biểu đồ doanh thu (Hóa đơn đã thu)</Text>
            {!stats?.revenueSeries || stats.revenueSeries.length === 0 ? (
              <Text style={styles.emptyText}>
                Chưa có hóa đơn đã thanh toán trong khoảng thời gian này.
              </Text>
            ) : (
              <View style={styles.chartRow}>
                {stats.revenueSeries.map((bar, idx) => {
                  const pct = Math.max(10, Math.round((bar.amount / maxBarAmount) * 100));
                  return (
                    <View key={idx} style={styles.chartCol}>
                      <Text style={styles.barValue} numberOfLines={1}>
                        {formatShortVnd(bar.amount)}
                      </Text>
                      <View style={styles.barTrack}>
                        <View style={[styles.barFill, { height: `${pct}%` }]} />
                      </View>
                      <Text style={styles.barLabel}>{bar.label}</Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Appointment Status Breakdown */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Phân bổ trạng thái lịch hẹn</Text>
            <View style={styles.statusRow}>
              <View style={styles.statusBox}>
                <Text style={[styles.statusNum, { color: '#FBBF24' }]}>
                  {stats?.appointments.pending || 0}
                </Text>
                <Text style={styles.statusLbl}>Chờ duyệt</Text>
              </View>
              <View style={styles.statusBox}>
                <Text style={[styles.statusNum, { color: '#38BDF8' }]}>
                  {stats?.appointments.confirmed || 0}
                </Text>
                <Text style={styles.statusLbl}>Đã xác nhận</Text>
              </View>
              <View style={styles.statusBox}>
                <Text style={[styles.statusNum, { color: '#34D399' }]}>
                  {stats?.appointments.completed || 0}
                </Text>
                <Text style={styles.statusLbl}>Hoàn thành</Text>
              </View>
              <View style={styles.statusBox}>
                <Text style={[styles.statusNum, { color: '#F87171' }]}>
                  {(stats?.appointments.cancelled || 0) +
                    (stats?.appointments.noShow || 0)}
                </Text>
                <Text style={styles.statusLbl}>Hủy / Vắng</Text>
              </View>
            </View>
          </View>

          {/* Top Services */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Dịch vụ được đặt nhiều nhất</Text>
            {!stats?.topServices?.length ? (
              <Text style={styles.emptyText}>Chưa có dữ liệu dịch vụ trong kỳ.</Text>
            ) : (
              stats.topServices.map((svc, idx) => (
                <View key={svc.id} style={styles.rankRow}>
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankBadgeText}>{idx + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rankName}>{svc.name}</Text>
                    <Text style={styles.rankSub}>
                      {svc.bookings} lượt đặt · {formatVnd(svc.revenue)}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* Top HairStyles */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Kiểu tóc được chọn nhiều nhất</Text>
            {!stats?.topHairStyles?.length ? (
              <Text style={styles.emptyText}>Chưa có dữ liệu kiểu tóc trong kỳ.</Text>
            ) : (
              stats.topHairStyles.map((hs, idx) => (
                <View key={hs.id} style={styles.rankRow}>
                  <View style={[styles.rankBadge, { backgroundColor: '#1E3A66' }]}>
                    <Text style={styles.rankBadgeText}>{idx + 1}</Text>
                  </View>
                  <Text style={[styles.rankName, { flex: 1 }]}>{hs.name}</Text>
                  <Text style={styles.rankCount}>{hs.bookings} lượt</Text>
                </View>
              ))
            )}
          </View>

          {/* Staff Performance */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Hiệu suất & Đánh giá nhân viên</Text>
            {(stats?.staffPerformance || []).map((st) => (
              <View key={st.staffId} style={styles.staffRow}>
                <StaffAvatar avatarUrl={st.avatarUrl} size={42} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rankName}>{st.fullName}</Text>
                  <Text style={styles.rankSub}>
                    Hoàn thành: {st.completedAppointments}/{st.totalAppointments} lịch · Thu:{' '}
                    {formatVnd(st.revenue)}
                  </Text>
                </View>
                <View style={styles.ratingPill}>
                  <Text style={styles.ratingPillText}>
                    ★ {st.ratingAvg.toFixed(1)} ({st.reviewCount})
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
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
  headerTitle: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '800', letterSpacing: 0.4 },
  headerSub: { color: '#8E9CAE', fontSize: 11.5, marginTop: 2 },
  exitBtn: {
    backgroundColor: '#1E3A66',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  exitBtnText: { color: '#93C5FD', fontSize: 12, fontWeight: '700' },
  rangeRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  rangeChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#101D33',
    borderWidth: 1,
    borderColor: '#1C3052',
    alignItems: 'center',
  },
  rangeChipActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.18)',
    borderColor: '#38BDF8',
  },
  rangeChipText: { color: '#8E9CAE', fontSize: 12, fontWeight: '600' },
  rangeChipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  mutedText: { color: '#8E9CAE', fontSize: 13 },
  scrollContent: { padding: 16, paddingBottom: 32, gap: 14 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: '#0E1B31',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1B2E4E',
    padding: 14,
  },
  kpiLabel: { color: '#8E9CAE', fontSize: 12, fontWeight: '600' },
  kpiValue: { fontSize: 18, fontWeight: '800', marginTop: 6 },
  kpiSub: { color: '#64748B', fontSize: 11, marginTop: 4 },
  sectionCard: {
    backgroundColor: '#0E1B31',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1B2E4E',
    padding: 16,
    gap: 12,
  },
  sectionTitle: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
  emptyText: { color: '#64748B', fontSize: 12.5 },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 140,
    paddingTop: 10,
    gap: 6,
  },
  chartCol: { flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end' },
  barValue: { color: '#94A3B8', fontSize: 10, marginBottom: 4 },
  barTrack: {
    width: 24,
    height: 90,
    backgroundColor: '#132440',
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: { width: '100%', backgroundColor: '#38BDF8', borderRadius: 8 },
  barLabel: { color: '#CBD5E1', fontSize: 10.5, marginTop: 6, fontWeight: '600' },
  statusRow: { flexDirection: 'row', gap: 8 },
  statusBox: {
    flex: 1,
    backgroundColor: '#0A1324',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#182A48',
  },
  statusNum: { fontSize: 17, fontWeight: '800' },
  statusLbl: { color: '#8E9CAE', fontSize: 11, marginTop: 2 },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rankBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  rankName: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  rankSub: { color: '#8E9CAE', fontSize: 11.5, marginTop: 2 },
  rankCount: { color: '#38BDF8', fontSize: 12.5, fontWeight: '700' },
  staffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#162744',
  },
  ratingPill: {
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  ratingPillText: { color: '#FBBF24', fontSize: 11.5, fontWeight: '700' },
});
