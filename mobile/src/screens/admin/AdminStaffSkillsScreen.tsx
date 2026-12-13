import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { AppIcon } from '../../components/AppIcon';
import { useToast } from '../../components/Toast';
import {
  AdminHairStyleItem,
  AdminServiceItem,
  AdminStaffItem,
  AdminStaffSkillItem,
  assignAdminStaffSkillsBulkApi,
  fetchAdminHairStylesApi,
  fetchAdminServicesApi,
  fetchAdminStaffSkillsApi,
  fetchAdminStaffsApi,
} from '../../services/adminApi';

interface AdminStaffSkillsScreenProps {
  onMenuPress?: () => void;
}

const PROFICIENCY_LEVELS = [
  { key: 'BASIC', label: 'Cơ bản' },
  { key: 'INTERMEDIATE', label: 'Khá' },
  { key: 'EXPERT', label: 'Thành thạo' },
];

export const AdminStaffSkillsScreen: React.FC<AdminStaffSkillsScreenProps> = ({
  onMenuPress,
}) => {
  const toast = useToast();

  const [mode, setMode] = useState<'by_staff' | 'by_target'>('by_staff');
  const [staffs, setStaffs] = useState<AdminStaffItem[]>([]);
  const [hairStyles, setHairStyles] = useState<AdminHairStyleItem[]>([]);
  const [services, setServices] = useState<AdminServiceItem[]>([]);
  const [skills, setSkills] = useState<AdminStaffSkillItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [selectedHairStyleIds, setSelectedHairStyleIds] = useState<string[]>([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);

  const [targetType, setTargetType] = useState<'hairstyle' | 'service'>('hairstyle');
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');
  const [selectedStaffIdsForTarget, setSelectedStaffIdsForTarget] = useState<string[]>([]);

  const [proficiencyLevel, setProficiencyLevel] = useState<string>('EXPERT');

  const loadAll = useCallback(async () => {
    try {
      const [st, hs, sv, sk] = await Promise.all([
        fetchAdminStaffsApi(),
        fetchAdminHairStylesApi(),
        fetchAdminServicesApi(),
        fetchAdminStaffSkillsApi(),
      ]);
      setStaffs(st);
      setHairStyles(hs);
      setServices(sv);
      setSkills(sk);

      if (st.length > 0 && !selectedStaffId) {
        setSelectedStaffId(st[0].id);
      }
      if (hs.length > 0 && !selectedTargetId) {
        setSelectedTargetId(hs[0].id);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải dữ liệu kỹ năng', 'Lỗi');
    } finally {
      setLoading(false);
    }
  }, [selectedStaffId, selectedTargetId, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (mode === 'by_staff' && selectedStaffId) {
      const staffSkills = skills.filter((s) => s.staffId === selectedStaffId);
      setSelectedHairStyleIds(
        staffSkills.map((s) => s.hairStyleId).filter(Boolean) as string[],
      );
      setSelectedServiceIds(
        staffSkills.map((s) => s.serviceId).filter(Boolean) as string[],
      );
    } else if (mode === 'by_target' && selectedTargetId) {
      const targetSkills = skills.filter((s) =>
        targetType === 'hairstyle'
          ? s.hairStyleId === selectedTargetId
          : s.serviceId === selectedTargetId,
      );
      setSelectedStaffIdsForTarget(targetSkills.map((s) => s.staffId));
    }
  }, [mode, selectedStaffId, targetType, selectedTargetId, skills]);

  const toggleItem = (
    id: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>,
  ) => {
    setter((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (mode === 'by_staff') {
        await assignAdminStaffSkillsBulkApi({
          mode: 'by_staff',
          staffId: selectedStaffId,
          hairStyleIds: selectedHairStyleIds,
          serviceIds: selectedServiceIds,
          proficiencyLevel,
        });
      } else {
        await assignAdminStaffSkillsBulkApi({
          mode: 'by_target',
          targetType,
          targetId: selectedTargetId,
          staffIds: selectedStaffIdsForTarget,
          proficiencyLevel,
        });
      }
      toast.success('Đã lưu phân công kỹ năng thành công!', 'Thành công');
      const freshSkills = await fetchAdminStaffSkillsApi();
      setSkills(freshSkills);
    } catch (err: any) {
      toast.error(err?.message || 'Không thể lưu kỹ năng', 'Lỗi');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={onMenuPress}>
          <AppIcon name="menu" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>KỸ NĂNG NHÂN VIÊN</Text>
          <Text style={styles.headerSub}>Gán nhanh chuyên môn & mức độ thành thạo</Text>
        </View>
      </View>

      <View style={styles.modeRow}>
        <TouchableOpacity
          style={[styles.modeBtn, mode === 'by_staff' && styles.modeBtnActive]}
          onPress={() => setMode('by_staff')}
        >
          <Text
            style={[
              styles.modeBtnText,
              mode === 'by_staff' && styles.modeBtnTextActive,
            ]}
          >
            Gán theo Nhân viên
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.modeBtn, mode === 'by_target' && styles.modeBtnActive]}
          onPress={() => setMode('by_target')}
        >
          <Text
            style={[
              styles.modeBtnText,
              mode === 'by_target' && styles.modeBtnTextActive,
            ]}
          >
            Gán theo Kiểu / Dịch vụ
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#38BDF8" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.sectionTitle}>MỨC ĐỘ THÀNH THẠO ÁP DỤNG</Text>
          <View style={styles.chipsRow}>
            {PROFICIENCY_LEVELS.map((lv) => {
              const active = proficiencyLevel === lv.key;
              return (
                <TouchableOpacity
                  key={lv.key}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setProficiencyLevel(lv.key)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {lv.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {mode === 'by_staff' ? (
            <>
              <Text style={styles.sectionTitle}>1. CHỌN NHÂN VIÊN</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipsRow}>
                  {staffs.map((st) => {
                    const active = selectedStaffId === st.id;
                    return (
                      <TouchableOpacity
                        key={st.id}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setSelectedStaffId(st.id)}
                      >
                        <Text
                          style={[styles.chipText, active && styles.chipTextActive]}
                        >
                          {st.fullName}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              <Text style={styles.sectionTitle}>2. TICK NHANH KIỂU TÓC ĐẢM NHẬN</Text>
              <View style={styles.wrapChips}>
                {hairStyles.map((hs) => {
                  const selected = selectedHairStyleIds.includes(hs.id);
                  return (
                    <TouchableOpacity
                      key={hs.id}
                      style={[styles.chip, selected && styles.chipActive]}
                      onPress={() => toggleItem(hs.id, setSelectedHairStyleIds)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextActive,
                        ]}
                      >
                        {selected ? '✓ ' : ''}
                        {hs.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.sectionTitle}>3. TICK NHANH DỊCH VỤ ĐẢM NHẬN</Text>
              <View style={styles.wrapChips}>
                {services.map((sv) => {
                  const selected = selectedServiceIds.includes(sv.id);
                  return (
                    <TouchableOpacity
                      key={sv.id}
                      style={[styles.chip, selected && styles.chipActive]}
                      onPress={() => toggleItem(sv.id, setSelectedServiceIds)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextActive,
                        ]}
                      >
                        {selected ? '✓ ' : ''}
                        {sv.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : (
            <>
              <Text style={styles.sectionTitle}>1. CHỌN LOẠI MỤC TIÊU</Text>
              <View style={styles.chipsRow}>
                <TouchableOpacity
                  style={[
                    styles.chip,
                    targetType === 'hairstyle' && styles.chipActive,
                  ]}
                  onPress={() => {
                    setTargetType('hairstyle');
                    if (hairStyles[0]) setSelectedTargetId(hairStyles[0].id);
                  }}
                >
                  <Text
                    style={[
                      styles.chipText,
                      targetType === 'hairstyle' && styles.chipTextActive,
                    ]}
                  >
                    Kiểu tóc
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.chip,
                    targetType === 'service' && styles.chipActive,
                  ]}
                  onPress={() => {
                    setTargetType('service');
                    if (services[0]) setSelectedTargetId(services[0].id);
                  }}
                >
                  <Text
                    style={[
                      styles.chipText,
                      targetType === 'service' && styles.chipTextActive,
                    ]}
                  >
                    Dịch vụ
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.sectionTitle}>
                2. CHỌN {targetType === 'hairstyle' ? 'KIỂU TÓC' : 'DỊCH VỤ'}
              </Text>
              <View style={styles.wrapChips}>
                {(targetType === 'hairstyle' ? hairStyles : services).map((t) => {
                  const active = selectedTargetId === t.id;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setSelectedTargetId(t.id)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {t.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.sectionTitle}>3. TICK NHANH NHÂN VIÊN PHÙ HỢP</Text>
              <View style={styles.wrapChips}>
                {staffs.map((st) => {
                  const selected = selectedStaffIdsForTarget.includes(st.id);
                  return (
                    <TouchableOpacity
                      key={st.id}
                      style={[styles.chip, selected && styles.chipActive]}
                      onPress={() =>
                        toggleItem(st.id, setSelectedStaffIdsForTarget)
                      }
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextActive,
                        ]}
                      >
                        {selected ? '✓ ' : ''}
                        {st.fullName}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          <TouchableOpacity
            style={styles.saveBtn}
            onPress={handleSave}
            disabled={saving}
          >
            <Text style={styles.saveBtnText}>
              {saving ? 'Đang lưu phân công...' : 'Lưu gán nhanh kỹ năng'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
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
  modeRow: {
    flexDirection: 'row',
    padding: 10,
    gap: 8,
    backgroundColor: '#081020',
    borderBottomWidth: 1,
    borderBottomColor: '#172844',
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#0F1C34',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1E3256',
  },
  modeBtnActive: { backgroundColor: '#0EA5E925', borderColor: '#38BDF8' },
  modeBtnText: { color: '#94A3B8', fontSize: 12.5, fontWeight: '700' },
  modeBtnTextActive: { color: '#38BDF8' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 14, paddingBottom: 32 },
  sectionTitle: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '800',
    marginTop: 14,
    marginBottom: 8,
  },
  chipsRow: { flexDirection: 'row', gap: 8 },
  wrapChips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#0F1C34',
    borderWidth: 1,
    borderColor: '#1E3256',
  },
  chipActive: { backgroundColor: '#0EA5E925', borderColor: '#38BDF8' },
  chipText: { color: '#94A3B8', fontSize: 12.5, fontWeight: '600' },
  chipTextActive: { color: '#38BDF8' },
  saveBtn: {
    marginTop: 24,
    backgroundColor: '#0EA5E9',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});
