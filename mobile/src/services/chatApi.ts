import axios from 'axios';
import { API_BASE_URL } from './api';
import { MOCK_HAIRSTYLES } from './mockHairstyles';
import { MOCK_SERVICES } from './mockData';
import { HairStyleItem } from '../types/hairstyle';
import { ServiceItem } from '../types/service';
import {
  ChatMessageItem,
  ChatSuggestionItem,
  ChatSuggestionsPayload,
  CustomerHairProfile,
  SendChatMessagePayload,
} from '../types/chat';

export const MAX_CHAT_MESSAGE_LENGTH = 1000;

let activeSessionId = `session-${Date.now()}`;
let hasStartedExplicitNewSession = false;
let activeOwnerKey: string | null = null;

function formatChatReplyText(rawText: string): string {
  if (!rawText) return '';
  return rawText
    .replace(/\r\n/g, '\n')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/^[ \t]*[*•+][ \t]+/gm, '- ')
    .replace(/([.:!?])[ \t]+[*•][ \t]+/g, '$1\n- ')
    .replace(/([.:!?])[ \t]+-[ \t]+/g, '$1\n- ')
    .replace(/\*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const WELCOME_MESSAGE: ChatMessageItem = {
  id: 'welcome-1',
  sessionId: activeSessionId,
  senderRole: 'ASSISTANT',
  content: [
    'Xin chào! Mình là Trợ lý AI Stylist của Hair Salon AI.',
    'Để tư vấn chuẩn nhất, bạn chia sẻ giúp mình:',
    '- Kiểu tóc mong muốn',
    '- Độ dài tóc hiện tại',
    '- Tình trạng tóc (khỏe, khô xơ hay đã tẩy nhuộm)',
    '- Phong cách cá nhân hoặc dáng mặt của bạn nhé!',
  ].join('\n'),
  suggestions: {
    hairStyles: [
      {
        id: MOCK_HAIRSTYLES[0].id,
        type: 'hairstyle',
        name: MOCK_HAIRSTYLES[0].name,
        subtitle: MOCK_HAIRSTYLES[0].subtitle,
        price: MOCK_HAIRSTYLES[0].priceFrom,
        detailUrl: `/hair-styles/${MOCK_HAIRSTYLES[0].id}`,
      },
      {
        id: MOCK_HAIRSTYLES[4]?.id || MOCK_HAIRSTYLES[1].id,
        type: 'hairstyle',
        name: MOCK_HAIRSTYLES[4]?.name || MOCK_HAIRSTYLES[1].name,
        subtitle: MOCK_HAIRSTYLES[4]?.subtitle || MOCK_HAIRSTYLES[1].subtitle,
        price: MOCK_HAIRSTYLES[4]?.priceFrom || MOCK_HAIRSTYLES[1].priceFrom,
        detailUrl: `/hair-styles/${MOCK_HAIRSTYLES[4]?.id || MOCK_HAIRSTYLES[1].id}`,
      },
    ],
    services: [
      {
        id: MOCK_SERVICES[0].id,
        type: 'service',
        name: MOCK_SERVICES[0].name,
        subtitle: `${MOCK_SERVICES[0].durationMinutes} phút`,
        price: MOCK_SERVICES[0].price,
        durationMinutes: MOCK_SERVICES[0].durationMinutes,
        detailUrl: `/services/${MOCK_SERVICES[0].id}`,
      },
    ],
  },
  createdAt: new Date().toISOString(),
};

let localChatHistoryStore: ChatMessageItem[] = [WELCOME_MESSAGE];

export function getActiveChatSessionId(): string {
  return activeSessionId;
}

export function startNewChatSession(): ChatMessageItem[] {
  hasStartedExplicitNewSession = true;
  activeSessionId = `session-${Date.now()}`;
  const freshWelcome: ChatMessageItem = {
    ...WELCOME_MESSAGE,
    id: `welcome-${Date.now()}`,
    sessionId: activeSessionId,
    createdAt: new Date().toISOString(),
  };
  localChatHistoryStore = [freshWelcome];
  return [...localChatHistoryStore];
}

function syncOwnerState(customerId?: string) {
  const nextOwnerKey = customerId ? String(customerId) : 'guest';
  if (activeOwnerKey !== null && activeOwnerKey !== nextOwnerKey) {
    hasStartedExplicitNewSession = false;
    activeSessionId = `session-${Date.now()}`;
    localChatHistoryStore = [
      {
        ...WELCOME_MESSAGE,
        id: `welcome-${Date.now()}`,
        sessionId: activeSessionId,
        createdAt: new Date().toISOString(),
      },
    ];
  }
  activeOwnerKey = nextOwnerKey;
}

export function extractLocalHairProfile(messages: ChatMessageItem[]): CustomerHairProfile {
  const joined = messages
    .filter((m) => m.senderRole === 'USER')
    .map((m) => m.content)
    .join(' ')
    .toLowerCase();

  const profile: CustomerHairProfile = {};
  const styleKeywords = [
    'layer',
    'bob',
    'pixie',
    'uốn xoăn sóng',
    'uốn sóng',
    'gợn sóng',
    'undercut',
    'fade',
    'side part',
    'mullet',
    'duỗi',
    'nhuộm',
  ];
  const foundStyle = styleKeywords.find((kw) => joined.includes(kw));
  if (foundStyle) {
    profile.desiredStyle = foundStyle.charAt(0).toUpperCase() + foundStyle.slice(1);
  }

  if (joined.includes('ngắn') || joined.includes('chạm cằm') || joined.includes('pixie') || joined.includes('bob')) {
    profile.hairLength = 'Tóc ngắn';
  } else if (joined.includes('ngang vai') || joined.includes('trung bình')) {
    profile.hairLength = 'Ngang vai';
  } else if (joined.includes('dài')) {
    profile.hairLength = 'Tóc dài';
  }

  if (joined.includes('hư tổn') || joined.includes('khô') || joined.includes('xơ')) {
    profile.hairCondition = 'Khô xơ / hư tổn';
  } else if (joined.includes('tẩy') || joined.includes('nhuộm')) {
    profile.hairCondition = 'Đã xử lý hóa chất';
  } else if (joined.includes('mỏng') || joined.includes('thưa')) {
    profile.hairCondition = 'Mỏng / thưa';
  } else if (joined.includes('khỏe')) {
    profile.hairCondition = 'Tóc khỏe';
  }

  const notes: string[] = [];
  if (joined.includes('mặt tròn')) notes.push('Mặt tròn');
  if (joined.includes('mặt vuông')) notes.push('Mặt vuông');
  if (joined.includes('trái xoan')) notes.push('Trái xoan');
  if (joined.includes('cá tính')) notes.push('Cá tính');
  if (joined.includes('thanh lịch') || joined.includes('công sở')) notes.push('Thanh lịch');
  if (joined.includes('trẻ trung') || joined.includes('gọn gàng')) notes.push('Trẻ trung');
  if (notes.length > 0) profile.personalStyle = notes.join(', ');

  return profile;
}

/**
 * Tự động phân tích nội dung chat để gợi ý kiểu tóc & dịch vụ thực tế của salon
 */
export function buildSmartSuggestionsFromText(
  userContent: string,
  aiText: string = '',
): ChatSuggestionsPayload {
  const userLower = userContent.toLowerCase();
  const aiLower = aiText.toLowerCase();
  const userWantsBooking =
    /(đặt\s*lịch|đặt\s*cắt|book\s*lịch|muốn\s*đặt|muốn\s*cắt|hẹn\s*lịch|đăng\s*ký\s*cắt|làm\s*kiểu\s*này|cắt\s*kiểu\s*này|chọn\s*kiểu\s*này|đặt\s*kiểu\s*này|đặt\s*ngay|book\s*ngay)/i.test(
      userLower,
    );
  const aiAsksBooking =
    /(có\s*muốn\s*đặt\s*lịch|muốn\s*đặt\s*lịch|đặt\s*lịch\s*ngay|đặt\s*lịch\s*không|lên\s*lịch\s*hẹn|hỗ\s*trợ\s*đặt\s*lịch|đặt\s*lịch\s*cắt)/i.test(
      aiLower,
    );
  const wantsBooking = userWantsBooking || aiAsksBooking;
  const mentionsHair = MOCK_HAIRSTYLES.some((hs) =>
    userLower.includes(hs.name.toLowerCase()),
  );
  const mentionsService = MOCK_SERVICES.some((s) =>
    userLower.includes(s.name.toLowerCase()),
  );
  const wantsHairStyleInfo =
    mentionsHair ||
    /(kiểu\s*tóc\s*nào|mẫu\s*tóc\s*nào|tư\s*vấn\s*kiểu|gợi\s*ý\s*kiểu|hợp\s*kiểu\s*gì|để\s*tóc\s*gì|cắt\s*kiểu\s*gì|tóc\s*nào\s*hợp|kiểu\s*nào\s*đẹp|thông\s*tin.*kiểu\s*tóc|chi\s*tiết.*kiểu|kiểu\s*tóc\s*của\s*quán|có\s*những\s*kiểu\s*nào|mẫu\s*tóc\s*của\s*salon|xem\s*kiểu\s*tóc|kiểu\s*(tóc\s*)?này|mẫu\s*(tóc\s*)?này)/i.test(
      userLower,
    );
  const wantsServiceInfo =
    mentionsService ||
    /(dịch\s*vụ|bảng\s*giá|giá\s*bao\s*nhiêu|bao\s*nhiêu\s*tiền|chi\s*phí|giá\s*cả|chi\s*tiết.*dịch\s*vụ|thông\s*tin.*dịch\s*vụ)/i.test(
      userLower,
    );

  if (!wantsBooking && !wantsHairStyleInfo && !wantsServiceInfo) {
    return { hairStyles: [], services: [], canBook: false };
  }

  const text = `${userContent} ${aiText}`.toLowerCase();

  const matchedHair = MOCK_HAIRSTYLES.filter((hs) => {
    const name = hs.name.toLowerCase();
    const face = hs.faceShape.toLowerCase();
    const desc = hs.description.toLowerCase();
    if (text.includes(name)) return true;
    if (text.includes('tròn') && face.includes('tròn')) return true;
    if (text.includes('vuông') && face.includes('vuông')) return true;
    if (text.includes('trái xoan') && face.includes('trái xoan')) return true;
    if (text.includes('nam') && hs.genderCategory === 'MALE') return true;
    if (text.includes('nữ') && hs.genderCategory === 'FEMALE') return true;
    if (text.includes('ngắn') && hs.lengthCategory === 'SHORT') return true;
    if (text.includes('dài') && hs.lengthCategory === 'LONG') return true;
    if (text.includes('uốn') && (name.includes('uốn') || desc.includes('uốn'))) return true;
    return false;
  });

  const chosenHair = (matchedHair.length > 0 ? matchedHair : MOCK_HAIRSTYLES.slice(0, 2)).slice(0, 2);

  const matchedServices = MOCK_SERVICES.filter((svc) => {
    const name = svc.name.toLowerCase();
    if (text.includes(name)) return true;
    if (text.includes('uốn') && svc.category === 'curl-straighten') return true;
    if (text.includes('nhuộm') && svc.category === 'dye') return true;
    if ((text.includes('phục hồi') || text.includes('hư tổn') || text.includes('dưỡng')) && svc.category === 'treatment') return true;
    if (text.includes('gội') && svc.category === 'shampoo') return true;
    if ((text.includes('cắt') || text.includes('nam') || text.includes('nữ')) && svc.category === 'cut') return true;
    return false;
  });

  const chosenServices = (matchedServices.length > 0 ? matchedServices : MOCK_SERVICES.slice(0, 2)).slice(0, 2);

  const hairStyles: ChatSuggestionItem[] = chosenHair.map((hs) => ({
    id: hs.id,
    type: 'hairstyle',
    name: hs.name,
    subtitle: `${hs.subtitle} · Mặt ${hs.faceShape}`,
    price: hs.priceFrom,
    detailUrl: `/hair-styles/${hs.id}`,
  }));

  const services: ChatSuggestionItem[] = chosenServices.map((svc) => ({
    id: svc.id,
    type: 'service',
    name: svc.name,
    subtitle: `${svc.durationMinutes} phút · ${svc.categoryName}`,
    price: svc.price,
    durationMinutes: svc.durationMinutes,
    detailUrl: `/services/${svc.id}`,
  }));

  return {
    hairStyles: wantsHairStyleInfo || wantsBooking ? hairStyles : [],
    services: wantsServiceInfo || wantsBooking ? services : [],
    canBook: wantsBooking,
  };
}

function generateOfflineStylistReply(content: string): string {
  const lower = content.toLowerCase();

  if (lower.includes('tròn')) {
    return [
      'Với khuôn mặt tròn, bạn nên ưu tiên các kiểu tóc tạo độ phồng nhẹ ở đỉnh đầu và ôm hai bên má:',
      '- Layer nữ: giúp gương mặt thanh thoát, cân đối hơn.',
      '- Tóc dài gợn sóng: tạo độ bồng bềnh mềm mại hai bên má.',
      'Tóc bạn hiện tại dài ngang vai hay dài, và tình trạng tóc có khô xơ không?',
    ].join('\n');
  }
  if (lower.includes('nam') || lower.includes('undercut') || lower.includes('fade')) {
    return [
      'Với phong cách nam gọn gàng, lịch lãm, bạn có thể chọn:',
      '- Undercut: gọn hai bên, lịch lãm, dễ tạo kiểu.',
      '- Fade nam: cắt sát chuyển tầng sắc nét, thời gian chỉ khoảng 30–35 phút.',
      'Mình đã đính kèm các thẻ gợi ý phù hợp bên dưới cho bạn!',
    ].join('\n');
  }
  if (lower.includes('hư tổn') || lower.includes('phục hồi') || lower.includes('dưỡng')) {
    return [
      'Nếu tóc đang khô xơ hoặc hư tổn do uốn/nhuộm, bạn nên trải nghiệm:',
      '- Phục hồi tóc (60 phút · 500.000đ): cấp ẩm sâu và phục hồi sợi tóc hư tổn.',
      '- Gội đầu dưỡng sinh: làm sạch nhẹ nhàng và nuôi dưỡng chân tóc.',
    ].join('\n');
  }
  if (lower.includes('nhuộm') || lower.includes('uốn')) {
    return [
      'Salon hiện có các dịch vụ tạo kiểu và lên màu nổi bật:',
      '- Uốn tóc (800.000đ): tạo sóng lơi tự nhiên, giữ nếp bền.',
      '- Nhuộm tóc (900.000đ): chuẩn tone, hạn chế khô xơ.',
      'Bạn có thể bấm xem chi tiết hoặc đặt lịch ngay trên thẻ bên dưới nhé!',
    ].join('\n');
  }

  return [
    'Mình đã ghi nhận chia sẻ của bạn! Để đề xuất kiểu tóc và dịch vụ chuẩn nhất của salon, bạn cho mình biết thêm:',
    '- Độ dài tóc hiện tại',
    '- Tình trạng tóc (khỏe hay khô xơ)',
    '- Phong cách bạn thích nhé!',
  ].join('\n');
}

/**
 * Tải lịch sử hội thoại từ Backend theo khách hàng hoặc sessionId
 * - Nếu mới mở app (chưa có tin nhắn trong RAM và chưa bấm "+ Mới"): gọi /chat-messages/history?customerId=... để khôi phục phiên gần nhất từ DB.
 * - Nếu đang trong phiên có tin nhắn hoặc vừa bấm "+ Mới": gọi /chat-messages/session/:sessionId.
 */
export async function fetchChatHistoryApi(
  customerId?: string,
  sessionId?: string,
): Promise<ChatMessageItem[]> {
  syncOwnerState(customerId);

  const shouldLoadSessionDirectly =
    Boolean(sessionId) ||
    hasStartedExplicitNewSession ||
    localChatHistoryStore.length > 1;

  const targetSession = sessionId || activeSessionId;

  try {
    const useLatestHistory = !shouldLoadSessionDirectly && Boolean(customerId);
    const url = useLatestHistory
      ? `${API_BASE_URL}/chat-messages/history`
      : `${API_BASE_URL}/chat-messages/session/${encodeURIComponent(targetSession)}`;

    const response = await axios.get(url, {
      params: useLatestHistory && customerId ? { customerId } : undefined,
      timeout: 4500,
    });

    if (Array.isArray(response.data) && response.data.length > 0) {
      const latestSessionId = String(
        response.data[response.data.length - 1]?.sessionId || targetSession,
      );
      activeSessionId = latestSessionId;

      const mapped: ChatMessageItem[] = response.data.map((m: any) => ({
        id: String(m.id),
        sessionId: String(m.sessionId || latestSessionId),
        senderRole: m.senderRole === 'USER' ? 'USER' : 'ASSISTANT',
        content:
          m.senderRole === 'ASSISTANT'
            ? formatChatReplyText(String(m.content || ''))
            : String(m.content || ''),
        createdAt: m.createdAt || new Date().toISOString(),
      }));

      const welcomeForSession: ChatMessageItem = {
        ...WELCOME_MESSAGE,
        sessionId: latestSessionId,
      };
      localChatHistoryStore = [welcomeForSession, ...mapped];
      return [...localChatHistoryStore];
    }
  } catch {
    // Fallback to local store
  }

  return [...localChatHistoryStore];
}

/**
 * Hiệu ứng stream từng cụm từ mượt mà trên Mobile khi backend trả về hoặc offline
 */
async function emitProgressiveText(
  fullText: string,
  onChunk?: (partial: string) => void,
): Promise<void> {
  if (!onChunk) return;
  const words = fullText.split(/(\s+)/);
  let acc = '';
  for (let i = 0; i < words.length; i++) {
    acc += words[i];
    if (i % 4 === 0 || i === words.length - 1) {
      onChunk(acc);
      await new Promise<void>((r) => setTimeout(r, 22));
    }
  }
}

export function resolveHairStyleFromSuggestion(
  suggestion: ChatSuggestionItem,
): HairStyleItem {
  const matched = MOCK_HAIRSTYLES.find(
    (h) =>
      h.id === suggestion.id ||
      h.name.toLowerCase() === suggestion.name.toLowerCase(),
  );
  if (matched) return matched;

  const isMale = suggestion.subtitle?.toLowerCase().includes('nam');
  const isFemale = suggestion.subtitle?.toLowerCase().includes('nữ');
  const price = suggestion.price || 150000;

  return {
    id: suggestion.id,
    name: suggestion.name,
    genderCategory: isMale ? 'MALE' : isFemale ? 'FEMALE' : 'UNISEX',
    genderLabel: isMale ? 'Nam' : isFemale ? 'Nữ' : 'Unisex',
    lengthCategory: 'MEDIUM',
    lengthLabel: 'Trung bình',
    subtitle: suggestion.subtitle || 'Kiểu tóc tại Hair Salon AI',
    tagLabel: 'Gợi ý AI',
    faceShape: 'Mọi dáng mặt',
    lengthDetail: 'Tùy chỉnh theo dáng mặt',
    priceFrom: price,
    priceFromFormatted: `${price.toLocaleString('vi-VN')}đ`,
    description:
      suggestion.subtitle || 'Kiểu tóc được tư vấn bởi AI Hair Stylist.',
    imageUrl: suggestion.imageUrl || undefined,
    avatarType: isMale ? 'undercut' : 'layer_nu',
    relatedServices: [],
    experiencedStaff: [],
  };
}

export function resolveServiceFromSuggestion(
  suggestion: ChatSuggestionItem,
): ServiceItem {
  const matched = MOCK_SERVICES.find(
    (s) =>
      s.id === suggestion.id ||
      s.name.toLowerCase() === suggestion.name.toLowerCase(),
  );
  if (matched) return matched;

  const price = suggestion.price || 150000;
  return {
    id: suggestion.id,
    name: suggestion.name,
    category: 'cut',
    categoryName: 'Dịch vụ',
    durationMinutes: suggestion.durationMinutes || 45,
    price,
    priceFormatted: `${price.toLocaleString('vi-VN')}đ`,
    iconType: 'scissors',
    imageUrl: suggestion.imageUrl || undefined,
    description: suggestion.subtitle || 'Dịch vụ tại Hair Salon AI',
  };
}

/**
 * Gửi tin nhắn cho AI Stylist và nhận phản hồi kèm hồ sơ tóc + thẻ gợi ý thực tế
 */
export async function sendChatMessageApi(
  payload: SendChatMessagePayload,
): Promise<{
  userItem: ChatMessageItem;
  assistantItem: ChatMessageItem;
  customerProfile: CustomerHairProfile;
}> {
  const trimmed = payload.content.trim();
  if (!trimmed) {
    throw new Error('Vui lòng nhập nội dung tin nhắn.');
  }
  if (trimmed.length > MAX_CHAT_MESSAGE_LENGTH) {
    throw new Error(
      `Tin nhắn vượt quá giới hạn ${MAX_CHAT_MESSAGE_LENGTH} ký tự.`,
    );
  }

  syncOwnerState(payload.customerId);
  const sessionId = payload.sessionId || activeSessionId;
  activeSessionId = sessionId;

  const userItem: ChatMessageItem = {
    id: `user-${Date.now()}`,
    sessionId,
    senderRole: 'USER',
    content: trimmed,
    createdAt: new Date().toISOString(),
  };

  localChatHistoryStore = [...localChatHistoryStore, userItem];
  const localProfile = extractLocalHairProfile(localChatHistoryStore);

  try {
    const response = await axios.post(
      `${API_BASE_URL}/chat-messages/send`,
      {
        customerId: payload.customerId,
        sessionId,
        content: trimmed,
      },
      { timeout: 16000 },
    );

    if (response.data && response.data.aiResponse) {
      const aiText = formatChatReplyText(String(response.data.aiResponse));
      await emitProgressiveText(aiText, payload.onStreamChunk);

      const serverSuggestions: ChatSuggestionsPayload =
        response.data.suggestions
          ? response.data.suggestions
          : { hairStyles: [], services: [], canBook: false };

      const profile: CustomerHairProfile =
        response.data.customerProfile || localProfile;

      const assistantItem: ChatMessageItem = {
        id: String(response.data.id || `bot-${Date.now()}`),
        sessionId: String(response.data.sessionId || sessionId),
        senderRole: 'ASSISTANT',
        content: aiText,
        suggestions: serverSuggestions,
        customerProfile: profile,
        createdAt: response.data.createdAt || new Date().toISOString(),
      };

      localChatHistoryStore = [...localChatHistoryStore, assistantItem];
      return { userItem, assistantItem, customerProfile: profile };
    }
  } catch (error: any) {
    // Ném lỗi nghiệp vụ thực sự (400 độ dài / 429 rate limit) ra UI
    const status = error?.response?.status;
    if (status === 400 || status === 429) {
      localChatHistoryStore = localChatHistoryStore.filter(
        (m) => m.id !== userItem.id,
      );
      const msg = Array.isArray(error.response?.data?.message)
        ? error.response.data.message.join(', ')
        : error.response?.data?.message;
      throw new Error(msg || 'Không thể gửi tin nhắn.');
    }
  }

  await new Promise<void>((resolve) => setTimeout(resolve, 450));
  const offlineReply = generateOfflineStylistReply(trimmed);
  await emitProgressiveText(offlineReply, payload.onStreamChunk);

  const assistantItem: ChatMessageItem = {
    id: `bot-${Date.now()}`,
    sessionId,
    senderRole: 'ASSISTANT',
    content: offlineReply,
    suggestions: buildSmartSuggestionsFromText(trimmed, offlineReply),
    customerProfile: localProfile,
    createdAt: new Date().toISOString(),
  };

  localChatHistoryStore = [...localChatHistoryStore, assistantItem];
  return { userItem, assistantItem, customerProfile: localProfile };
}
