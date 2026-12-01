export type ChatSenderRole = 'USER' | 'ASSISTANT';

export interface ChatSuggestionItem {
  id: string;
  type: 'hairstyle' | 'service';
  name: string;
  subtitle: string;
  price: number;
  durationMinutes?: number;
  imageUrl?: string | null;
}

export interface ChatSuggestionsPayload {
  hairStyles: ChatSuggestionItem[];
  services: ChatSuggestionItem[];
}

export interface ChatMessageItem {
  id: string;
  sessionId: string;
  senderRole: ChatSenderRole;
  content: string;
  suggestions?: ChatSuggestionsPayload;
  createdAt: string;
}

export interface SendChatMessagePayload {
  customerId?: string;
  sessionId?: string;
  content: string;
}
