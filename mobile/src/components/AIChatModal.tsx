import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Animated,
  Easing,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatVietnamTime } from '../utils/vietnamTime';
import { AuthUser } from '../types/auth';
import {
  ChatMessageItem,
  ChatSuggestionItem,
  CustomerHairProfile,
} from '../types/chat';
import { HairStyleItem } from '../types/hairstyle';
import { ServiceItem } from '../types/service';
import {
  MAX_CHAT_MESSAGE_LENGTH,
  extractLocalHairProfile,
  fetchChatHistoryApi,
  getActiveChatSessionId,
  sendChatMessageApi,
  startNewChatSession,
  resolveHairStyleFromSuggestion,
  resolveServiceFromSuggestion,
} from '../services/chatApi';
import { AppIcon } from './AppIcon';

interface AIChatModalProps {
  visible: boolean;
  user?: AuthUser | null;
  onClose: () => void;
  onSelectHairStyle?: (hairStyle: HairStyleItem) => void;
  onSelectService?: (service: ServiceItem) => void;
  onBookSuggestion?: (suggestion: ChatSuggestionItem) => void;
}

const QUICK_PROMPTS = [
  'Mặt tròn, tóc ngang vai hơi khô xơ hợp kiểu gì?',
  'Tóc nam ngắn gọn, phong cách trẻ trung',
  'Tóc hư tổn do tẩy nhuộm nên làm dịch vụ gì?',
  'Bảng giá cắt & uốn nhuộm tại salon',
];

const TypingDots: React.FC = () => {
  const dot1 = useRef(new Animated.Value(0.3)).current;
  const dot2 = useRef(new Animated.Value(0.3)).current;
  const dot3 = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const createPulse = (anim: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 320,
            easing: Easing.ease,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0.3,
            duration: 320,
            easing: Easing.ease,
            useNativeDriver: true,
          }),
        ]),
      );

    const a1 = createPulse(dot1, 0);
    const a2 = createPulse(dot2, 160);
    const a3 = createPulse(dot3, 320);

    a1.start();
    a2.start();
    a3.start();

    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [dot1, dot2, dot3]);

  return (
    <View style={styles.typingDotsRow}>
      <Animated.View style={[styles.typingDot, { opacity: dot1 }]} />
      <Animated.View style={[styles.typingDot, { opacity: dot2 }]} />
      <Animated.View style={[styles.typingDot, { opacity: dot3 }]} />
    </View>
  );
};

export const AIChatModal: React.FC<AIChatModalProps> = ({
  visible,
  user,
  onClose,
  onSelectHairStyle,
  onSelectService,
  onBookSuggestion,
}) => {
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<any>(null);

  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [hairProfile, setHairProfile] = useState<CustomerHairProfile>({});
  const [inputText, setInputText] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [streamingText, setStreamingText] = useState<string>('');
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let mounted = true;
    const effectiveCustomerId = user?.customerId || user?.id;
    const loadHistory = async () => {
      setLoadingHistory(true);
      setErrorBanner(null);
      try {
        const list = await fetchChatHistoryApi(effectiveCustomerId);
        if (mounted) {
          setMessages(list);
          setHairProfile(extractLocalHairProfile(list));
        }
      } finally {
        if (mounted) setLoadingHistory(false);
      }
    };
    loadHistory();
    return () => {
      mounted = false;
    };
  }, [visible, user?.customerId, user?.id]);

  useEffect(() => {
    if (visible && (messages.length > 0 || streamingText)) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [visible, messages.length, isTyping, streamingText]);

  const handleSend = async (overrideText?: string) => {
    const content = (overrideText ?? inputText).trim();
    if (!content || isTyping) return;

    if (content.length > MAX_CHAT_MESSAGE_LENGTH) {
      setErrorBanner(
        `Tin nhắn không được vượt quá ${MAX_CHAT_MESSAGE_LENGTH} ký tự.`,
      );
      return;
    }

    setErrorBanner(null);
    if (!overrideText) {
      setInputText('');
    }

    const tempUserMsg: ChatMessageItem = {
      id: `temp-user-${Date.now()}`,
      sessionId: getActiveChatSessionId(),
      senderRole: 'USER',
      content,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempUserMsg]);
    setIsTyping(true);
    setStreamingText('');

    try {
      const effectiveCustomerId = user?.customerId || user?.id || '1';
      const { assistantItem, customerProfile } = await sendChatMessageApi({
        customerId: effectiveCustomerId,
        sessionId: getActiveChatSessionId(),
        content,
        onStreamChunk: (partial) => setStreamingText(partial),
      });
      setStreamingText('');
      setHairProfile(customerProfile);
      setMessages((prev) => [...prev, assistantItem]);
    } catch (err: any) {
      setStreamingText('');
      setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id));
      setErrorBanner(
        err?.message || 'Kết nối đang gián đoạn nhẹ. Vui lòng thử lại nhé!',
      );
    } finally {
      setIsTyping(false);
    }
  };

  const handleNewChat = () => {
    if (isTyping) return;
    const fresh = startNewChatSession();
    setMessages(fresh);
    setHairProfile({});
    setErrorBanner(null);
  };

  const handleViewSuggestion = (item: ChatSuggestionItem) => {
    if (item.type === 'hairstyle' && onSelectHairStyle) {
      const found = resolveHairStyleFromSuggestion(item);
      onClose();
      onSelectHairStyle(found);
      return;
    }
    if (item.type === 'service' && onSelectService) {
      const svc = resolveServiceFromSuggestion(item);
      onClose();
      onSelectService(svc);
      return;
    }
    if (onBookSuggestion) {
      onClose();
      onBookSuggestion(item);
    }
  };

  const formatTime = (iso: string) => formatVietnamTime(iso, '');

  const hasProfileInfo = Boolean(
    hairProfile.desiredStyle ||
      hairProfile.hairLength ||
      hairProfile.hairCondition ||
      hairProfile.personalStyle,
  );

  const renderSuggestionCard = (
    item: ChatSuggestionItem,
    canBook: boolean = false,
  ) => {
    const isHair = item.type === 'hairstyle';
    return (
      <View key={`${item.type}-${item.id}`} style={styles.suggestionCard}>
        <View style={styles.suggestionTopRow}>
          <View
            style={[
              styles.suggestionBadge,
              isHair ? styles.badgeHair : styles.badgeService,
            ]}
          >
            <Text
              style={[
                styles.suggestionBadgeText,
                isHair ? styles.badgeHairText : styles.badgeServiceText,
              ]}
            >
              {isHair ? '✨ Kiểu tóc' : '✂ Dịch vụ'}
            </Text>
          </View>
          <Text style={styles.suggestionPrice}>
            {item.price.toLocaleString('vi-VN')}đ
          </Text>
        </View>

        <Text style={styles.suggestionName} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.suggestionSubtitle} numberOfLines={1}>
          {item.subtitle}
        </Text>

        <View style={styles.suggestionActions}>
          <TouchableOpacity
            style={styles.cardOutlineBtn}
            onPress={() => handleViewSuggestion(item)}
            activeOpacity={0.75}
          >
            <Text style={styles.cardOutlineBtnText}>Xem chi tiết →</Text>
          </TouchableOpacity>
          {canBook && (
            <TouchableOpacity
              style={styles.cardPrimaryBtn}
              onPress={() => {
                onClose();
                onBookSuggestion?.(item);
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.cardPrimaryBtnText}>Đặt lịch</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  if (!visible) return null;

  const topSafePadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 8 : 16,
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={[
          styles.sheetContainer,
          {
            paddingTop: topSafePadding,
            paddingBottom: Math.max(insets.bottom, 8),
          },
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.aiAvatarCircle}>
                <AppIcon name="sparkle" size={20} color="#FFFFFF" />
                <View style={styles.headerOnlineDot} />
              </View>
              <View>
                <Text style={styles.headerTitle}>AI Hair Stylist</Text>
                <Text style={styles.headerSubtitle}>
                  {isTyping
                    ? 'Đang phân tích & trả lời...'
                    : 'Tư vấn tóc & dịch vụ thực tế'}
                </Text>
              </View>
            </View>

            <View style={styles.headerRight}>
              <TouchableOpacity
                style={styles.newChatBtn}
                onPress={handleNewChat}
                activeOpacity={0.75}
              >
                <Text style={styles.newChatText}>+ Mới</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={onClose}
                activeOpacity={0.75}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Thanh tổng hợp 4 thông tin khách đã cung cấp */}
          {hasProfileInfo && (
            <View style={styles.profileSummaryBar}>
              <Text style={styles.profileSummaryTitle}>HỒ SƠ TƯ VẤN:</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.profilePillsRow}
              >
                {hairProfile.desiredStyle && (
                  <View style={styles.profileChip}>
                    <Text style={styles.profileChipText}>
                      Kiểu: {hairProfile.desiredStyle}
                    </Text>
                  </View>
                )}
                {hairProfile.hairLength && (
                  <View style={styles.profileChip}>
                    <Text style={styles.profileChipText}>
                      Độ dài: {hairProfile.hairLength}
                    </Text>
                  </View>
                )}
                {hairProfile.hairCondition && (
                  <View style={styles.profileChip}>
                    <Text style={styles.profileChipText}>
                      Tình trạng: {hairProfile.hairCondition}
                    </Text>
                  </View>
                )}
                {hairProfile.personalStyle && (
                  <View style={styles.profileChip}>
                    <Text style={styles.profileChipText}>
                      Phong cách: {hairProfile.personalStyle}
                    </Text>
                  </View>
                )}
              </ScrollView>
            </View>
          )}

          {/* Error / Rate-limit Banner */}
          {errorBanner && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>⚠️ {errorBanner}</Text>
            </View>
          )}

          {/* Messages List */}
          <ScrollView
            ref={scrollViewRef}
            style={styles.messagesScroll}
            contentContainerStyle={styles.messagesContent}
            keyboardShouldPersistTaps="handled"
          >
            {loadingHistory && messages.length === 0 ? (
              <Text style={styles.historyLoadingText}>
                Đang tải lịch sử hội thoại...
              </Text>
            ) : (
              messages.map((msg) => {
                const isUser = msg.senderRole === 'USER';
                const allSuggestions = [
                  ...(msg.suggestions?.hairStyles || []),
                  ...(msg.suggestions?.services || []),
                ];

                return (
                  <View
                    key={msg.id}
                    style={[
                      styles.msgBlock,
                      isUser ? styles.msgBlockUser : styles.msgBlockBot,
                    ]}
                  >
                    <View
                      style={[
                        styles.bubble,
                        isUser ? styles.bubbleUser : styles.bubbleBot,
                      ]}
                    >
                      <Text
                        style={[
                          styles.bubbleText,
                          isUser ? styles.bubbleTextUser : styles.bubbleTextBot,
                        ]}
                      >
                        {msg.content}
                      </Text>
                      <Text
                        style={[
                          styles.timeText,
                          isUser ? styles.timeTextUser : styles.timeTextBot,
                        ]}
                      >
                        {formatTime(msg.createdAt)}
                      </Text>
                    </View>

                    {/* Thẻ gợi ý kiểu tóc / dịch vụ */}
                    {!isUser && allSuggestions.length > 0 && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.suggestionsScroll}
                      >
                        {allSuggestions.map((item) =>
                          renderSuggestionCard(
                            item,
                            Boolean(msg.suggestions?.canBook),
                          ),
                        )}
                      </ScrollView>
                    )}
                  </View>
                );
              })
            )}

            {/* Trạng thái đang trả lời / Streaming text */}
            {isTyping && (
              <View style={[styles.msgBlock, styles.msgBlockBot]}>
                {streamingText ? (
                  <View style={[styles.bubble, styles.bubbleBot]}>
                    <Text style={[styles.bubbleText, styles.bubbleTextBot]}>
                      {streamingText}
                      <Text style={{ color: '#A78BFA' }}> ▍</Text>
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[styles.bubble, styles.bubbleBot, styles.typingBubble]}
                  >
                    <TypingDots />
                    <Text style={styles.typingLabel}>
                      AI Stylist đang trả lời...
                    </Text>
                  </View>
                )}
              </View>
            )}
          </ScrollView>

          {/* Quick Prompt Chips */}
          <View style={styles.quickPromptsWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickPromptsScroll}
              keyboardShouldPersistTaps="handled"
            >
              {QUICK_PROMPTS.map((q) => (
                <TouchableOpacity
                  key={q}
                  style={styles.quickChip}
                  onPress={() => handleSend(q)}
                  disabled={isTyping}
                  activeOpacity={0.75}
                >
                  <Text style={styles.quickChipText}>{q}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Input Bar */}
          <View style={styles.inputRow}>
            <View style={styles.inputWrap}>
              <TextInput
                style={styles.textInput}
                value={inputText}
                onChangeText={setInputText}
                onFocus={() => {
                  setTimeout(() => {
                    scrollViewRef.current?.scrollToEnd({ animated: true });
                  }, 180);
                }}
                placeholder="Hỏi AI về kiểu tóc, độ dài, tình trạng tóc..."
                placeholderTextColor="#64748B"
                multiline
                maxLength={MAX_CHAT_MESSAGE_LENGTH}
                editable={!isTyping}
                returnKeyType="default"
              />
              {inputText.length > 750 && (
                <Text style={styles.charCountText}>
                  {inputText.length}/{MAX_CHAT_MESSAGE_LENGTH}
                </Text>
              )}
            </View>
            <TouchableOpacity
              style={[
                styles.sendBtn,
                (!inputText.trim() || isTyping) && styles.sendBtnDisabled,
              ]}
              onPress={() => handleSend()}
              disabled={!inputText.trim() || isTyping}
              activeOpacity={0.8}
            >
              <Text style={styles.sendBtnText}>Gửi</Text>
            </TouchableOpacity>
          </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  sheetContainer: {
    flex: 1,
    backgroundColor: '#0A1325',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#0F1D36',
    borderBottomWidth: 1,
    borderBottomColor: '#1E3356',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  aiAvatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  headerOnlineDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#0F1D36',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
  },
  headerSubtitle: {
    color: '#94A3B8',
    fontSize: 11.5,
    marginTop: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  newChatBtn: {
    backgroundColor: '#172A4D',
    borderWidth: 1,
    borderColor: '#2B4C80',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  newChatText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1A2742',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    color: '#CBD5E1',
    fontSize: 15,
    fontWeight: '700',
  },
  profileSummaryBar: {
    backgroundColor: '#0C1A33',
    borderBottomWidth: 1,
    borderBottomColor: '#1B3156',
    paddingVertical: 7,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  profileSummaryTitle: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '800',
  },
  profilePillsRow: {
    gap: 6,
  },
  profileChip: {
    backgroundColor: '#172D54',
    borderWidth: 1,
    borderColor: '#2B4E8A',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  profileChipText: {
    color: '#E0F2FE',
    fontSize: 11,
    fontWeight: '600',
  },
  errorBanner: {
    backgroundColor: '#3B151B',
    borderBottomWidth: 1,
    borderBottomColor: '#EF4444',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  errorBannerText: {
    color: '#FCA5A5',
    fontSize: 12,
    fontWeight: '600',
  },
  messagesScroll: {
    flex: 1,
  },
  messagesContent: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
  },
  historyLoadingText: {
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 24,
    fontSize: 13,
  },
  msgBlock: {
    maxWidth: '100%',
  },
  msgBlockUser: {
    alignItems: 'flex-end',
  },
  msgBlockBot: {
    alignItems: 'flex-start',
  },
  bubble: {
    maxWidth: '86%',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  bubbleUser: {
    backgroundColor: '#2563EB',
    borderBottomRightRadius: 4,
  },
  bubbleBot: {
    backgroundColor: '#112240',
    borderWidth: 1,
    borderColor: '#1E3A5F',
    borderBottomLeftRadius: 4,
  },
  bubbleText: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  bubbleTextUser: {
    color: '#FFFFFF',
  },
  bubbleTextBot: {
    color: '#E2E8F0',
  },
  timeText: {
    fontSize: 10,
    marginTop: 4,
  },
  timeTextUser: {
    color: 'rgba(255,255,255,0.72)',
    textAlign: 'right',
  },
  timeTextBot: {
    color: '#64748B',
  },
  suggestionsScroll: {
    paddingTop: 8,
    paddingBottom: 2,
    gap: 10,
  },
  suggestionCard: {
    width: 215,
    backgroundColor: '#0F1E38',
    borderWidth: 1,
    borderColor: '#244270',
    borderRadius: 14,
    padding: 11,
  },
  suggestionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  suggestionBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeHair: {
    backgroundColor: 'rgba(124, 58, 237, 0.22)',
    borderWidth: 1,
    borderColor: '#8B5CF6',
  },
  badgeService: {
    backgroundColor: 'rgba(14, 165, 233, 0.18)',
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  suggestionBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  badgeHairText: {
    color: '#C4B5FD',
  },
  badgeServiceText: {
    color: '#7DD3FC',
  },
  suggestionPrice: {
    color: '#38BDF8',
    fontSize: 12.5,
    fontWeight: '800',
  },
  suggestionName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  suggestionSubtitle: {
    color: '#94A3B8',
    fontSize: 11.5,
    marginBottom: 10,
  },
  suggestionActions: {
    flexDirection: 'row',
    gap: 8,
  },
  cardOutlineBtn: {
    flex: 1.2,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  cardOutlineBtnText: {
    color: '#CBD5E1',
    fontSize: 11.5,
    fontWeight: '700',
  },
  cardPrimaryBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: '#2563EB',
    alignItems: 'center',
  },
  cardPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  typingDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  typingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#A78BFA',
  },
  typingLabel: {
    color: '#94A3B8',
    fontSize: 12.5,
    fontStyle: 'italic',
  },
  quickPromptsWrap: {
    borderTopWidth: 1,
    borderTopColor: '#162848',
    backgroundColor: '#0B162C',
    paddingVertical: 8,
  },
  quickPromptsScroll: {
    paddingHorizontal: 12,
    gap: 8,
  },
  quickChip: {
    backgroundColor: '#132647',
    borderWidth: 1,
    borderColor: '#244175',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
  },
  quickChipText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
    gap: 8,
    backgroundColor: '#0A1325',
  },
  inputWrap: {
    flex: 1,
  },
  textInput: {
    minHeight: 42,
    maxHeight: 100,
    backgroundColor: '#112240',
    borderWidth: 1,
    borderColor: '#233E6B',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 13.5,
  },
  charCountText: {
    color: '#94A3B8',
    fontSize: 10,
    textAlign: 'right',
    marginTop: 2,
    marginRight: 6,
  },
  sendBtn: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 16,
    height: 42,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#334155',
    opacity: 0.7,
  },
  sendBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
});
