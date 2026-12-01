import axios from 'axios';
import { API_BASE_URL } from './api';
import { MOCK_HAIRSTYLES } from './mockHairstyles';
import { MOCK_SERVICES } from './mockData';
import {
  ChatMessageItem,
  ChatSuggestionItem,
  ChatSuggestionsPayload,
  SendChatMessagePayload,
} from '../types/chat';

let activeSessionId = `session-${Date.now()}`;

const WELCOME_MESSAGE: ChatMessageItem = {
  id: 'welcome-1',
  sessionId: activeSessionId,
  senderRole: 'ASSISTANT',
  content:
    'Xin chào! Tôi là Trợ lý AI Stylist của Hair Salon AI ✨\nBạn muốn tư vấn kiểu tóc hợp khuôn mặt, chọn dịch vụ uốn/nhuộm/phục hồi hay đặt lịch hôm nay?',
  suggestions: {
    hairStyles: [
      {
        id: MOCK_HAIRSTYLES[0].id,
        type: 'hairstyle',
        name: MOCK_HAIRSTYLES[0].name,
        subtitle: MOCK_HAIRSTYLES[0].subtitle,
        price: MOCK_HAIRSTYLES[0].priceFrom,
      },
      {
        id: MOCK_HAIRSTYLES[4]?.id || MOCK_HAIRSTYLES[1].id,
        type: 'hairstyle',
        name: MOCK_HAIRSTYLES[4]?.name || MOCK_HAIRSTYLES[1].name,
        subtitle: MOCK_HAIRSTYLES[4]?.subtitle || MOCK_HAIRSTYLES[1].subtitle,
        price: MOCK_HAIRSTYLES[4]?.priceFrom || MOCK_HAIRSTYLES[1].priceFrom,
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

/**
 * Tự động phân tích nội dung chat để gợi ý kiểu tóc & dịch vụ phù hợp nhất
 */
export function buildSmartSuggestionsFromText(
  userContent: string,
  aiText: string = '',
): ChatSuggestionsPayload {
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
  }));

  const services: ChatSuggestionItem[] = chosenServices.map((svc) => ({
    id: svc.id,
    type: 'service',
    name: svc.name,
    subtitle: `${svc.durationMinutes} phút · ${svc.categoryName}`,
    price: svc.price,
    durationMinutes: svc.durationMinutes,
  }));

  return { hairStyles, services };
}

function generateOfflineStylistReply(content: string): string {
  const lower = content.toLowerCase();

  if (lower.includes('tròn')) {
    return 'Với khuôn mặt tròn, bạn nên ưu tiên các kiểu tóc tạo độ phồng nhẹ ở đỉnh đầu và ôm hai bên má như **Layer nữ** hoặc **Tóc dài gợn sóng** để giúp gương mặt thanh thoát, cân đối hơn. Bạn có thể bấm vào thẻ gợi ý bên dưới để xem chi tiết hoặc đặt lịch ngay nhé!';
  }
  if (lower.includes('nam') || lower.includes('undercut') || lower.includes('fade')) {
    return 'Với phong cách nam gọn gàng, lịch lãm, **Undercut** hoặc **Fade nam** đang là lựa chọn rất được ưa chuộng tại salon. Thời gian cắt & tạo kiểu chỉ khoảng 30–35 phút. Mình đã đính kèm các thẻ gợi ý phù hợp bên dưới cho bạn!';
  }
  if (lower.includes('hư tổn') || lower.includes('phục hồi') || lower.includes('dưỡng')) {
    return 'Nếu tóc đang khô xơ hoặc hư tổn do uốn/nhuộm, bạn nên trải nghiệm liệu trình **Phục hồi tóc Nano Keratin** (60 phút) kết hợp **Gội đầu dưỡng sinh** để cấp ẩm sâu và phục hồi độ bóng mượt cho sợi tóc.';
  }
  if (lower.includes('nhuộm') || lower.includes('uốn')) {
    return 'Salon hiện có dịch vụ **Uốn tóc** tạo sóng lơi tự nhiên và **Nhuộm tóc** chuẩn tone bền màu nhập khẩu. Bạn có thể chọn trực tiếp thẻ dịch vụ hoặc kiểu tóc bên dưới để đặt lịch với Stylist chuyên môn phù hợp nhé!';
  }
  if (lower.includes('giá') || lower.includes('bảng giá')) {
    return 'Giá dịch vụ tại Hair Salon AI rất minh bạch: Cắt tóc chỉ từ 100.000đ – 150.000đ, Gội đầu dưỡng sinh từ 120.000đ, Uốn/Nhuộm từ 800.000đ – 900.000đ. Bạn xem nhanh các thẻ gợi ý bên dưới hoặc bấm Đặt lịch để chọn khung giờ trống!';
  }

  return `Cảm ơn bạn đã nhắn cho AI Stylist! Với nhu cầu "${content}", salon gợi ý bạn tham khảo các kiểu tóc và dịch vụ phù hợp nhất bên dưới. Bạn có thể bấm **Xem** hoặc **Đặt lịch** trực tiếp ngay trên thẻ nhé!`;
}

/**
 * Tải lịch sử hội thoại từ Backend (hoặc cache cục bộ nếu offline)
 */
export async function fetchChatHistoryApi(
  customerId?: string,
  sessionId?: string,
): Promise<ChatMessageItem[]> {
  const targetSession = sessionId || activeSessionId;

  try {
    const url = targetSession
      ? `${API_BASE_URL}/chat-messages/session/${encodeURIComponent(targetSession)}`
      : `${API_BASE_URL}/chat-messages/history`;
    const response = await axios.get(url, {
      params: !targetSession && customerId ? { customerId } : undefined,
      timeout: 3500,
    });

    if (Array.isArray(response.data) && response.data.length > 0) {
      const mapped: ChatMessageItem[] = response.data.map((m: any) => ({
        id: String(m.id),
        sessionId: String(m.sessionId || targetSession),
        senderRole: m.senderRole === 'USER' ? 'USER' : 'ASSISTANT',
        content: String(m.content || ''),
        suggestions:
          m.senderRole === 'ASSISTANT'
            ? buildSmartSuggestionsFromText('', String(m.content || ''))
            : undefined,
        createdAt: m.createdAt || new Date().toISOString(),
      }));
      localChatHistoryStore = [WELCOME_MESSAGE, ...mapped];
      return [...localChatHistoryStore];
    }
  } catch {
    // Fallback to local store
  }

  return [...localChatHistoryStore];
}

/**
 * Gửi tin nhắn cho AI Stylist và nhận phản hồi kèm thẻ gợi ý
 */
export async function sendChatMessageApi(
  payload: SendChatMessagePayload,
): Promise<{
  userItem: ChatMessageItem;
  assistantItem: ChatMessageItem;
}> {
  const sessionId = payload.sessionId || activeSessionId;
  activeSessionId = sessionId;

  const userItem: ChatMessageItem = {
    id: `user-${Date.now()}`,
    sessionId,
    senderRole: 'USER',
    content: payload.content.trim(),
    createdAt: new Date().toISOString(),
  };

  localChatHistoryStore = [...localChatHistoryStore, userItem];

  try {
    const response = await axios.post(
      `${API_BASE_URL}/chat-messages/send`,
      {
        customerId: payload.customerId,
        sessionId,
        content: payload.content.trim(),
      },
      { timeout: 8000 },
    );

    if (response.data && response.data.aiResponse) {
      const aiText = String(response.data.aiResponse);
      const serverSuggestions: ChatSuggestionsPayload | undefined =
        response.data.suggestions &&
        (response.data.suggestions.hairStyles?.length > 0 ||
          response.data.suggestions.services?.length > 0)
          ? response.data.suggestions
          : buildSmartSuggestionsFromText(payload.content, aiText);

      const assistantItem: ChatMessageItem = {
        id: String(response.data.id || `bot-${Date.now()}`),
        sessionId: String(response.data.sessionId || sessionId),
        senderRole: 'ASSISTANT',
        content: aiText,
        suggestions: serverSuggestions,
        createdAt: response.data.createdAt || new Date().toISOString(),
      };

      localChatHistoryStore = [...localChatHistoryStore, assistantItem];
      return { userItem, assistantItem };
    }
  } catch {
    // Fallback offline AI response
  }

  // Giả lập độ trễ tự nhiên nhẹ khi offline để hiển thị trạng thái đang trả lời mượt mà
  await new Promise<void>((resolve) => setTimeout(resolve, 750));

  const offlineReply = generateOfflineStylistReply(payload.content);
  const assistantItem: ChatMessageItem = {
    id: `bot-${Date.now()}`,
    sessionId,
    senderRole: 'ASSISTANT',
    content: offlineReply,
    suggestions: buildSmartSuggestionsFromText(payload.content, offlineReply),
    createdAt: new Date().toISOString(),
  };

  localChatHistoryStore = [...localChatHistoryStore, assistantItem];
  return { userItem, assistantItem };
}
