import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Image,
  Keyboard,
} from 'react-native';
import { AppIcon } from './AppIcon';
import { useToast } from './Toast';
import { fetchServices, groupServicesByCategory } from '../services/api';
import { fetchHairStylesApi } from '../services/aiTryOnApi';
import { consultAppointmentServicesApi } from '../services/bookingApi';
import { HairStyleItem } from '../types/hairstyle';
import { ServiceItem } from '../types/service';
import {
  getServiceRecommendationsForOptions,
  OptionServiceRecommendation,
} from '../constants/hairStyleOptions';

export interface ConsultationTarget {
  id: string;
  customerName: string;
  hairStyleId?: string | null;
  hairStyleName?: string | null;
  aiTryOnResultId?: string | null;
  aiTryOnResultImageUrl?: string | null;
  consultationNote?: string;
  services: Array<{
    id: string;
    name: string;
    price: number;
    durationMinutes: number;
  }>;
}

export interface ConsultationAIContext {
  hairStyleId?: string | null;
  customOptions?: Record<string, string>;
  aiTryOnResultId?: string | null;
  aiTryOnResultImageUrl?: string | null;
}

interface ConsultationModalProps {
  visible: boolean;
  appointment: ConsultationTarget | null;
  /** Ngữ cảnh vừa chọn từ AI Try-On tại quán (kiểu tóc, các option mở rộng, ảnh kết quả AI) */
  aiContext?: ConsultationAIContext | null;
  onClose: () => void;
  onSaved?: () => void;
  onOpenAITryOn?: (hairStyle?: HairStyleItem | null) => void;
}

const formatCurrency = (val: number) =>
  `${Math.round(Number(val || 0)).toLocaleString('vi-VN')}đ`;

export const ConsultationModal: React.FC<ConsultationModalProps> = ({
  visible,
  appointment,
  aiContext = null,
  onClose,
  onSaved,
  onOpenAITryOn,
}) => {
  const toast = useToast();

  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [hairStyles, setHairStyles] = useState<HairStyleItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);

  const [selectedHairStyleId, setSelectedHairStyleId] = useState<string | null>(
    null,
  );
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [consultationNote, setConsultationNote] = useState('');
  const [saving, setSaving] = useState(false);

  const hsScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const hsScrollWidthRef = useRef<number>(0);
  const hsChipLayoutsRef = useRef<Record<string, { x: number; width: number }>>(
    {},
  );

  const scrollSelectedHairStyleToCenter = (hsKey: string) => {
    const layout = hsChipLayoutsRef.current[hsKey];
    const containerW = hsScrollWidthRef.current;
    if (!layout || !containerW || !hsScrollRef.current) return;
    const targetX = Math.max(0, layout.x + layout.width / 2 - containerW / 2);
    hsScrollRef.current.scrollTo({ x: targetX, animated: true });
  };

  useEffect(() => {
    if (!visible || loadingCatalog) return;
    const key = selectedHairStyleId ? String(selectedHairStyleId) : '__none__';
    const timer = setTimeout(() => {
      scrollSelectedHairStyleToCenter(key);
    }, 100);
    return () => clearTimeout(timer);
  }, [visible, loadingCatalog, selectedHairStyleId, hairStyles.length]);

  useEffect(() => {
    if (!visible || !appointment) return;

    setSelectedHairStyleId(
      aiContext?.hairStyleId ?? appointment.hairStyleId ?? null,
    );
    setSelectedServiceIds(appointment.services.map((s) => String(s.id)));
    setConsultationNote(appointment.consultationNote || '');

    let cancelled = false;
    setLoadingCatalog(true);
    Promise.all([
      fetchHairStylesApi().catch(() => [] as HairStyleItem[]),
      fetchServices({ page: 1, limit: 50 })
        .then((r) => r.data)
        .catch(() => [] as ServiceItem[]),
    ])
      .then(([hsList, svcList]) => {
        if (cancelled) return;
        setHairStyles(hsList);
        setServices(svcList);
      })
      .finally(() => {
        if (!cancelled) setLoadingCatalog(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, appointment, aiContext]);

  const selectedHairStyle = useMemo(
    () => hairStyles.find((h) => String(h.id) === String(selectedHairStyleId)) || null,
    [hairStyles, selectedHairStyleId],
  );

  // Đề xuất từ các tùy chọn mở rộng AI (màu tóc -> nhuộm, xoăn -> uốn, v.v.)
  const optionRecommendations: OptionServiceRecommendation[] = useMemo(
    () => getServiceRecommendationsForOptions(aiContext?.customOptions),
    [aiContext?.customOptions],
  );

  // Tập ID dịch vụ đề xuất + lý do đề xuất cho từng dịch vụ (từ cả kiểu tóc lẫn option AI)
  const { recommendedServiceIds, serviceReasonMap } = useMemo(() => {
    const ids = new Set<string>();
    const reasonMap: Record<string, string> = {};

    if (selectedHairStyle) {
      if (Array.isArray(selectedHairStyle.relatedServiceItems)) {
        selectedHairStyle.relatedServiceItems.forEach((s) => {
          const sid = String(s.id);
          ids.add(sid);
          if (!reasonMap[sid]) reasonMap[sid] = 'Theo kiểu tóc';
        });
      }
      if (Array.isArray(selectedHairStyle.relatedServices)) {
        const lowerNames = selectedHairStyle.relatedServices.map((n) =>
          n.toLowerCase(),
        );
        services.forEach((svc) => {
          if (
            lowerNames.some(
              (ln) =>
                svc.name.toLowerCase().includes(ln) ||
                ln.includes(svc.name.toLowerCase()),
            )
          ) {
            const sid = String(svc.id);
            ids.add(sid);
            if (!reasonMap[sid]) reasonMap[sid] = 'Theo kiểu tóc';
          }
        });
      }
    }

    // Ánh xạ từng option chọn thêm sang dịch vụ tương ứng
    optionRecommendations.forEach((rec) => {
      services.forEach((svc) => {
        const lowerSvc = svc.name.toLowerCase();
        if (rec.keywords.some((kw) => lowerSvc.includes(kw))) {
          const sid = String(svc.id);
          ids.add(sid);
          reasonMap[sid] = `${rec.optionLabel}: ${rec.optionValue}`;
        }
      });
    });

    return { recommendedServiceIds: ids, serviceReasonMap: reasonMap };
  }, [selectedHairStyle, services, optionRecommendations]);

  const groupedServices = useMemo(
    () => groupServicesByCategory(services),
    [services],
  );

  // Mỗi nhóm dịch vụ chỉ được chọn tối đa 1 dịch vụ (giống giao diện đặt lịch khách hàng)
  const toggleService = (serviceId: string) => {
    setSelectedServiceIds((prev) => {
      if (prev.includes(serviceId)) {
        return prev.filter((id) => id !== serviceId);
      }
      const targetGroup = groupedServices.find((g) =>
        g.services.some((s) => String(s.id) === serviceId),
      );
      if (!targetGroup) {
        return [...prev, serviceId];
      }
      const sameGroupIds = new Set(
        targetGroup.services.map((s) => String(s.id)),
      );
      return [...prev.filter((id) => !sameGroupIds.has(id)), serviceId];
    });
  };

  const applyRecommendedServices = () => {
    if (recommendedServiceIds.size === 0) return;
    // Giữ tối đa 1 dịch vụ đề xuất cho mỗi nhóm
    const pickedPerGroup: string[] = [];
    groupedServices.forEach((group) => {
      const firstRec = group.services.find((s) =>
        recommendedServiceIds.has(String(s.id)),
      );
      if (firstRec) {
        pickedPerGroup.push(String(firstRec.id));
      }
    });
    if (pickedPerGroup.length > 0) {
      setSelectedServiceIds(pickedPerGroup);
      toast.info('Đã áp dụng các dịch vụ đề xuất (tối đa 1 dịch vụ/nhóm).');
    }
  };

  const summary = useMemo(() => {
    const picked = services.filter((s) =>
      selectedServiceIds.includes(String(s.id)),
    );
    const totalPrice = picked.reduce((acc, s) => acc + Number(s.price || 0), 0);
    const totalDuration = picked.reduce(
      (acc, s) => acc + Number(s.durationMinutes || 45),
      0,
    );
    return { count: picked.length, totalPrice, totalDuration };
  }, [services, selectedServiceIds]);

  const handleSave = async () => {
    Keyboard.dismiss();
    if (!appointment || saving) return;
    if (selectedServiceIds.length === 0) {
      toast.warning('Vui lòng chọn ít nhất 1 dịch vụ để chốt cho khách hàng.');
      return;
    }

    setSaving(true);
    try {
      await consultAppointmentServicesApi(appointment.id, {
        hairStyleId: selectedHairStyleId,
        serviceIds: selectedServiceIds,
        consultationNote: consultationNote.trim(),
        aiTryOnResultId:
          aiContext?.aiTryOnResultId ?? appointment.aiTryOnResultId ?? undefined,
      });
      toast.success(
        `Đã chốt ${selectedServiceIds.length} dịch vụ (${formatCurrency(
          summary.totalPrice,
        )}) cho lịch hẹn #${appointment.id}`,
        'Chốt dịch vụ thành công',
      );
      onClose();
      if (onSaved) onSaved();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể lưu thông tin tư vấn.');
    } finally {
      setSaving(false);
    }
  };

  if (!visible || !appointment) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Tư vấn & Chốt dịch vụ</Text>
              <Text style={styles.subtitle}>
                Lịch hẹn #{appointment?.id} · Khách: {appointment?.customerName}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <AppIcon name="close" size={16} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          {loadingCatalog ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color="#38BDF8" />
              <Text style={styles.loadingText}>
                Đang tải danh mục kiểu tóc & dịch vụ...
              </Text>
            </View>
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.bodyScroll}
              keyboardShouldPersistTaps="handled"
            >
              {/* AI Consultation Action Banner */}
              <View style={styles.aiBanner}>
                {aiContext?.aiTryOnResultImageUrl ||
                appointment?.aiTryOnResultImageUrl ? (
                  <Image
                    source={{
                      uri:
                        aiContext?.aiTryOnResultImageUrl ||
                        appointment?.aiTryOnResultImageUrl ||
                        '',
                    }}
                    style={styles.aiThumb}
                  />
                ) : (
                  <View style={styles.aiIconBox}>
                    <AppIcon name="sparkle" size={20} color="#A78BFA" />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.aiBannerTitle}>
                    {aiContext?.aiTryOnResultImageUrl
                      ? 'Đã gắn kết quả thử AI mới nhất'
                      : 'Thử kiểu tóc AI cùng khách tại quán'}
                  </Text>
                  <Text style={styles.aiBannerSub}>
                    Mô phỏng trực quan để thống nhất kiểu tóc trước khi làm
                  </Text>
                </View>
                {onOpenAITryOn && (
                  <TouchableOpacity
                    style={styles.aiBtn}
                    onPress={() => {
                      onClose();
                      onOpenAITryOn(selectedHairStyle);
                    }}
                  >
                    <Text style={styles.aiBtnText}>Thử AI</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Recommendation Summary Box from HairStyle + Custom AI Options */}
              {(selectedHairStyle || optionRecommendations.length > 0) && (
                <View style={styles.recommendSummaryBox}>
                  <Text style={styles.recommendSummaryTitle}>
                    Đề xuất dịch vụ từ hệ thống
                  </Text>
                  {selectedHairStyle && (
                    <Text style={styles.recommendSummaryLine}>
                      • Kiểu tóc "{selectedHairStyle.name}" →{' '}
                      {selectedHairStyle.relatedServices?.join(', ') ||
                        'Cắt tạo kiểu'}
                    </Text>
                  )}
                  {optionRecommendations.map((rec) => (
                    <Text
                      key={rec.optionKey}
                      style={styles.recommendSummaryLine}
                    >
                      • {rec.optionLabel} ({rec.optionValue}) →{' '}
                      <Text style={{ color: '#FBBF24', fontWeight: '700' }}>
                        {rec.suggestedLabel}
                      </Text>
                    </Text>
                  ))}
                </View>
              )}

              {/* Step 1: HairStyle picker */}
              <Text style={styles.sectionLabel}>
                1. Kiểu tóc khách chọn (tùy chọn)
              </Text>
              <ScrollView
                ref={hsScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hsRow}
                onLayout={(e) => {
                  hsScrollWidthRef.current = e.nativeEvent.layout.width;
                  const key = selectedHairStyleId
                    ? String(selectedHairStyleId)
                    : '__none__';
                  scrollSelectedHairStyleToCenter(key);
                }}
              >
                <TouchableOpacity
                  style={[
                    styles.hsChip,
                    selectedHairStyleId === null && styles.hsChipActive,
                  ]}
                  onLayout={(e) => {
                    hsChipLayoutsRef.current.__none__ = {
                      x: e.nativeEvent.layout.x,
                      width: e.nativeEvent.layout.width,
                    };
                    if (selectedHairStyleId === null) {
                      scrollSelectedHairStyleToCenter('__none__');
                    }
                  }}
                  onPress={() => setSelectedHairStyleId(null)}
                >
                  <Text
                    style={[
                      styles.hsChipText,
                      selectedHairStyleId === null && styles.hsChipTextActive,
                    ]}
                  >
                    Không chọn kiểu
                  </Text>
                </TouchableOpacity>
                {hairStyles.map((hs) => {
                  const hsKey = String(hs.id);
                  const active = String(selectedHairStyleId) === hsKey;
                  return (
                    <TouchableOpacity
                      key={hs.id}
                      style={[styles.hsChip, active && styles.hsChipActive]}
                      onLayout={(e) => {
                        hsChipLayoutsRef.current[hsKey] = {
                          x: e.nativeEvent.layout.x,
                          width: e.nativeEvent.layout.width,
                        };
                        if (active) {
                          scrollSelectedHairStyleToCenter(hsKey);
                        }
                      }}
                      onPress={() => setSelectedHairStyleId(hsKey)}
                    >
                      <Text
                        style={[
                          styles.hsChipText,
                          active && styles.hsChipTextActive,
                        ]}
                      >
                        {hs.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Step 2: Services picker with system recommendations */}
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionLabel}>
                  2. Chốt danh sách dịch vụ thực hiện
                </Text>
                {recommendedServiceIds.size > 0 && (
                  <TouchableOpacity
                    style={styles.quickRecommendBtn}
                    onPress={applyRecommendedServices}
                  >
                    <Text style={styles.quickRecommendText}>
                      Chọn DV đề xuất ({recommendedServiceIds.size})
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.servicesGroupsContainer}>
                {groupedServices.map((group) => (
                  <View key={group.category} style={styles.categorySection}>
                    <View style={styles.categoryHeader}>
                      <Text style={styles.categoryTitle}>{group.title}</Text>
                      <Text style={styles.categoryHint}>Chọn tối đa 1</Text>
                    </View>
                    {group.services.map((svc) => {
                      const sid = String(svc.id);
                      const checked = selectedServiceIds.includes(sid);
                      const isRecommended = recommendedServiceIds.has(sid);

                      return (
                        <TouchableOpacity
                          key={sid}
                          style={[
                            styles.serviceOption,
                            checked && styles.serviceOptionChecked,
                          ]}
                          onPress={() => toggleService(sid)}
                          activeOpacity={0.8}
                        >
                          <View style={{ flex: 1 }}>
                            <View style={styles.svcNameRow}>
                              <Text style={styles.svcName} numberOfLines={1}>
                                {svc.name}
                              </Text>
                              {isRecommended && (
                                <View style={styles.recommendPill}>
                                  <Text style={styles.recommendPillText}>
                                    {serviceReasonMap[sid] || 'Đề xuất'}
                                  </Text>
                                </View>
                              )}
                            </View>
                            <View style={styles.svcMetaRow}>
                              <AppIcon name="clock" size={11} color="#8C9BB5" />
                              <Text style={styles.svcMeta}>
                                {svc.durationMinutes} phút
                              </Text>
                              <Text style={styles.svcPrice}>
                                · {formatCurrency(svc.price)}
                              </Text>
                            </View>
                          </View>

                          <View
                            style={[
                              styles.checkbox,
                              checked && styles.checkboxChecked,
                            ]}
                          >
                            {checked && (
                              <AppIcon name="check" size={12} color="#FFFFFF" />
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ))}
              </View>

              {/* Step 3: Consultation note */}
              <Text style={styles.sectionLabel}>
                3. Ghi chú tư vấn (chất tóc, lưu ý kỹ thuật)
              </Text>
              <TextInput
                style={styles.noteInput}
                value={consultationNote}
                onChangeText={setConsultationNote}
                placeholder="VD: Tóc từng tẩy nhẹ, đã tư vấn thêm phục hồi keratin..."
                placeholderTextColor="#64748B"
                multiline
                numberOfLines={3}
              />
            </ScrollView>
          )}

          {/* Footer Summary & Buttons */}
          <View style={styles.footerSummary}>
            <View>
              <Text style={styles.summaryMeta}>
                Đã chốt {summary.count} dịch vụ · ~{summary.totalDuration} phút
              </Text>
              <Text style={styles.summaryTotal}>
                {formatCurrency(summary.totalPrice)}
              </Text>
            </View>
            <View style={styles.footerBtns}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={onClose}
                disabled={saving}
              >
                <Text style={styles.cancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSave}
                disabled={saving || loadingCatalog}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#0B1222" />
                ) : (
                  <Text style={styles.saveText}>Chốt dịch vụ</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: '#111827',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1E293B',
    maxHeight: '88%',
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    gap: 10,
  },
  title: { color: '#F8FAFC', fontSize: 17, fontWeight: '700' },
  subtitle: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#0B1222',
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingBox: { padding: 32, alignItems: 'center', gap: 10 },
  loadingText: { color: '#94A3B8', fontSize: 13 },
  bodyScroll: { paddingHorizontal: 16, paddingTop: 12 },
  aiBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(167, 139, 250, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.35)',
    borderRadius: 12,
    padding: 10,
    gap: 10,
    marginBottom: 14,
  },
  aiThumb: { width: 42, height: 42, borderRadius: 10 },
  aiIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(167, 139, 250, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiBannerTitle: { color: '#F8FAFC', fontSize: 12.5, fontWeight: '700' },
  aiBannerSub: { color: '#CBD5E1', fontSize: 11, marginTop: 1 },
  aiBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#8B5CF6',
  },
  aiBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  recommendSummaryBox: {
    backgroundColor: 'rgba(251, 191, 36, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.32)',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
    gap: 4,
  },
  recommendSummaryTitle: {
    color: '#FBBF24',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 2,
  },
  recommendSummaryLine: {
    color: '#E2E8F0',
    fontSize: 12,
    lineHeight: 17,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
  },
  sectionLabel: {
    color: '#CBD5E1',
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 8,
  },
  hsRow: { gap: 8, paddingBottom: 4 },
  hsChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#0B1222',
    borderWidth: 1,
    borderColor: '#334155',
  },
  hsChipActive: {
    backgroundColor: 'rgba(85, 145, 255, 0.18)',
    borderColor: '#5591FF',
  },
  hsChipText: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  hsChipTextActive: { color: '#93C5FD' },
  quickRecommendBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(85, 145, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(85, 145, 255, 0.5)',
  },
  quickRecommendText: { color: '#93C5FD', fontSize: 11, fontWeight: '700' },
  servicesGroupsContainer: { gap: 16 },
  categorySection: { gap: 8 },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#1B2D4F',
  },
  categoryTitle: {
    color: '#93C5FD',
    fontSize: 12.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  categoryHint: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '600',
  },
  serviceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#101C34',
    borderWidth: 1,
    borderColor: '#1E3156',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  serviceOptionChecked: {
    borderColor: '#5591FF',
    backgroundColor: '#193260',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#3B5688',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#5591FF',
    borderColor: '#5591FF',
  },
  svcNameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  svcName: { color: '#F8FAFC', fontSize: 13.5, fontWeight: '700', flexShrink: 1 },
  recommendPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(85, 145, 255, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.45)',
  },
  recommendPillText: { color: '#93C5FD', fontSize: 10, fontWeight: '700' },
  svcMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  svcMeta: { color: '#8C9BB5', fontSize: 11.5 },
  svcPrice: { color: '#5591FF', fontSize: 12.5, fontWeight: '700' },
  noteInput: {
    backgroundColor: '#0B1222',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    padding: 10,
    color: '#F8FAFC',
    fontSize: 13,
    minHeight: 72,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  footerSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    backgroundColor: '#0B1222',
    gap: 10,
  },
  summaryMeta: { color: '#94A3B8', fontSize: 11 },
  summaryTotal: { color: '#10B981', fontSize: 16, fontWeight: '800', marginTop: 2 },
  footerBtns: { flexDirection: 'row', gap: 8 },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cancelText: { color: '#CBD5E1', fontSize: 13, fontWeight: '600' },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#5591FF',
    minWidth: 105,
    alignItems: 'center',
  },
  saveText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
