export type ChatSenderRole = 'USER' | 'ASSISTANT';

export interface ChatSuggestionItem {
  id: string;
  type: 'hairstyle' | 'service';
  name: string;
  subtitle: string;
  price: number;
  durationMinutes?: number;
  imageUrl?: string | null;
  detailUrl?: string;
}

export interface ChatSuggestionsPayload {
  hairStyles: ChatSuggestionItem[];
  services: ChatSuggestionItem[];
  canBook?: boolean;
}

export interface CustomerHairProfile {
  desiredStyle?: string;
  hairLength?: string;
  hairCondition?: string;
  personalStyle?: string;
}

export interface ChatMessageItem {
  id: string;
  sessionId: string;
  senderRole: ChatSenderRole;
  content: string;
  suggestions?: ChatSuggestionsPayload;
  customerProfile?: CustomerHairProfile;
  createdAt: string;
}

export interface SendChatMessagePayload {
  customerId?: string;
  sessionId?: string;
  content: string;
  onStreamChunk?: (partialText: string) => void;
}
