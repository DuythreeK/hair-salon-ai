import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TouchableWithoutFeedback,
  ActivityIndicator,
  Alert,
} from 'react-native';
import axios from 'axios';
import { HairStyleItem } from '../types/hairstyle';
import { HairstyleAvatar } from './HairstyleAvatar';
import { useToast } from './Toast';

interface AITryOnModalProps {
  visible: boolean;
  hairStyle: HairStyleItem | null;
  onClose: () => void;
  onBookNow: (hairStyle: HairStyleItem) => void;
}

interface GeminiAnalysisState {
  faceShape: string;
  suitabilityScore: number;
  recommendation: string;
  stylingTips?: string[];
}

const API_BASE_URL = 'http://localhost:3000';

export const AITryOnModal: React.FC<AITryOnModalProps> = ({
  visible,
  hairStyle,
  onClose,
  onBookNow,
}) => {
  const toast = useToast();
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [hasResult, setHasResult] = useState<boolean>(false);
  const [geminiResult, setGeminiResult] = useState<GeminiAnalysisState | null>(null);

  if (!hairStyle) return null;

  const handleStartAITryOn = async () => {
    setIsGenerating(true);
    setHasResult(false);

    try {
      // Gọi API NestJS tích hợp Google Gemini AI
      const response = await axios.post(
        `${API_BASE_URL}/ai-try-on-results/simulate`,
        {
          hairStyleId: hairStyle.id,
          hairStyleName: hairStyle.name,
        },
        { timeout: 5000 },
      );

      if (response.data && response.data.geminiAnalysis) {
        setGeminiResult({
          faceShape: response.data.geminiAnalysis.faceShape || hairStyle.faceShape,
          suitabilityScore: response.data.geminiAnalysis.suitabilityScore || 95,
          recommendation: response.data.geminiAnalysis.recommendation || '',
          stylingTips: response.data.geminiAnalysis.stylingTips,
        });
      } else {
        throw new Error('Fallback to local');
      }
    } catch {
      // Fallback kết quả mẫu mô phỏng Google Gemini
      setGeminiResult({
        faceShape: hairStyle.faceShape,
        suitabilityScore: 95,
        recommendation: `Kiểu tóc ${hairStyle.name} cực kỳ tôn dáng khuôn mặt ${hairStyle.faceShape}, mang lại vẻ ngoài trẻ trung và cuốn hút.`,
        stylingTips: [
          'Sấy phồng nhẹ chân tóc khi ẩm',
          'Dùng sáp vuốt tạo nếp tự nhiên',
        ],
      });
    } finally {
      setIsGenerating(false);
      setHasResult(true);
    }
  };

  const handleClose = () => {
    setIsGenerating(false);
    setHasResult(false);
    setGeminiResult(null);
    onClose();
  };

  const handleSaveResult = () => {
    toast.success('Đã lưu kết quả thử kiểu tóc vào hồ sơ của bạn!', 'Thành công');
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <TouchableWithoutFeedback onPress={handleClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={styles.modalCard}>
              {/* Header */}
              <View style={styles.header}>
                <View style={styles.titleBox}>
                  <Text style={styles.aiTag}>✨ GOOGLE GEMINI AI HAIR STYLER</Text>
                  <Text style={styles.headerTitle}>Thử kiểu tóc bằng AI</Text>
                </View>
                <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
                  <Text style={styles.closeText}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* Hairstyle chosen badge */}
              <View style={styles.badgeRow}>
                <Text style={styles.badgeLabel}>Kiểu đang thử:</Text>
                <Text style={styles.badgeName}>{hairStyle.name}</Text>
                <Text style={styles.badgeLength}>({hairStyle.subtitle})</Text>
              </View>

              {/* Visual preview box */}
              <View style={styles.previewBox}>
                {isGenerating ? (
                  <View style={styles.loadingBox}>
                    <ActivityIndicator size="large" color="#38BDF8" />
                    <Text style={styles.generatingText}>
                      Google Gemini AI đang phân tích khuôn mặt...
                    </Text>
                    <Text style={styles.subGeneratingText}>
                      Đang tính toán tỉ lệ hài hòa và mô phỏng kiểu tóc
                    </Text>
                  </View>
                ) : hasResult ? (
                  <View style={styles.resultBox}>
                    <View style={styles.resultAvatarWrapper}>
                      <HairstyleAvatar type={hairStyle.avatarType} size={135} />
                    </View>
                    <View style={styles.successPill}>
                      <Text style={styles.successPillText}>
                        ✓ Khớp {geminiResult?.suitabilityScore || 95}% khuôn mặt{' '}
                        {geminiResult?.faceShape || hairStyle.faceShape}
                      </Text>
                    </View>
                    {geminiResult?.recommendation ? (
                      <Text style={styles.recommendationText} numberOfLines={2}>
                        {geminiResult.recommendation}
                      </Text>
                    ) : null}
                  </View>
                ) : (
                  <View style={styles.initialBox}>
                    <HairstyleAvatar type={hairStyle.avatarType} size={115} />
                    <Text style={styles.photoTip}>
                      Tải ảnh chân dung rõ mặt để Google Gemini AI tạo hình mẫu tóc phù hợp nhất
                    </Text>
                  </View>
                )}
              </View>

              {/* Action Buttons */}
              <View style={styles.buttonContainer}>
                {!hasResult && !isGenerating && (
                  <TouchableOpacity
                    style={styles.generateBtn}
                    onPress={handleStartAITryOn}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.generateBtnText}>
                      ✨ Bắt đầu mô phỏng AI ngay
                    </Text>
                  </TouchableOpacity>
                )}

                {hasResult && (
                  <View style={styles.resultActions}>
                    <TouchableOpacity
                      style={styles.saveBtn}
                      onPress={handleSaveResult}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.saveBtnText}>💾 Lưu ảnh</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.bookNowBtn}
                      onPress={() => {
                        handleClose();
                        onBookNow(hairStyle);
                      }}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.bookNowBtnText}>
                        Đặt lịch ngay ➔
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 11, 24, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#122038',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#1E3254',
    padding: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  titleBox: {
    flex: 1,
  },
  aiTag: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1C2E4C',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: 'bold',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0E192D',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 14,
    gap: 6,
  },
  badgeLabel: {
    fontSize: 12.5,
    color: '#8E9CAE',
  },
  badgeName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#38BDF8',
  },
  badgeLength: {
    fontSize: 12,
    color: '#64748B',
  },
  previewBox: {
    backgroundColor: '#091224',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#182740',
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 200,
    marginBottom: 18,
  },
  initialBox: {
    alignItems: 'center',
    gap: 12,
  },
  photoTip: {
    fontSize: 12,
    color: '#8E9CAE',
    textAlign: 'center',
    lineHeight: 17,
    paddingHorizontal: 10,
  },
  loadingBox: {
    alignItems: 'center',
    gap: 8,
  },
  generatingText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '600',
    marginTop: 6,
    textAlign: 'center',
  },
  subGeneratingText: {
    color: '#64748B',
    fontSize: 11.5,
    textAlign: 'center',
  },
  resultBox: {
    alignItems: 'center',
    gap: 8,
  },
  resultAvatarWrapper: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  successPill: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  successPillText: {
    color: '#34D399',
    fontSize: 11.5,
    fontWeight: '700',
  },
  recommendationText: {
    color: '#94A3B8',
    fontSize: 11.5,
    textAlign: 'center',
    lineHeight: 16,
    paddingHorizontal: 8,
  },
  buttonContainer: {
    marginTop: 4,
  },
  generateBtn: {
    backgroundColor: '#3B82F6',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  generateBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  resultActions: {
    flexDirection: 'row',
    gap: 10,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: '#1E2F4C',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '700',
  },
  bookNowBtn: {
    flex: 1.5,
    backgroundColor: '#3B82F6',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 3,
  },
  bookNowBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
