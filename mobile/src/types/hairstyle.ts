import { ServiceItem } from './service';

export type HairGender = 'MALE' | 'FEMALE' | 'UNISEX';
export type HairLength = 'SHORT' | 'MEDIUM' | 'LONG';

export type AITryOnStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export type HairstyleAvatarType =
  | 'layer_nu'
  | 'bob_ngan'
  | 'pixie'
  | 'uon_xoan_song'
  | 'undercut'
  | 'bui_cao'
  | 'toc_dai_gon_song'
  | 'fade_nam';

export interface StylistInfo {
  id: string;
  name: string;
  avatarColor: string;
  hairType: string;
}

export interface HairStyleItem {
  id: string;
  name: string;
  genderCategory: HairGender;
  genderLabel: string;
  lengthCategory: HairLength;
  lengthLabel: string;
  subtitle: string;
  tagLabel: string;
  faceShape: string;
  lengthDetail: string;
  priceFrom: number;
  priceFromFormatted: string;
  description: string;
  imageUrl?: string;
  avatarType: HairstyleAvatarType;
  relatedServices: string[];
  relatedServiceItems?: ServiceItem[];
  experiencedStaff: StylistInfo[];
}

export type HairStyleFilter = 'all' | 'female' | 'male' | 'long' | 'short';

export interface HairFilterTab {
  id: HairStyleFilter;
  title: string;
}

export interface SelectedPortraitFile {
  uri: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png';
  fileSize: number;
  base64?: string;
  source: 'library' | 'camera';
}

export interface UploadedPortraitInfo {
  imageKey: string;
  mimeType: 'image/jpeg' | 'image/png';
  sizeBytes: number;
  signedUrl: string;
}

export interface SuggestedServiceInfo {
  id: string;
  name: string;
  price: number;
  durationMinutes: number;
}

export interface AITryOnResultRecord {
  id: string;
  customerId: string;
  hairStyleId: string;
  hairStyleName: string;
  hairStyleDescription: string | null;
  genderCategory: HairGender;
  originalImageKey: string;
  originalImageUrl: string;
  resultImageKey: string | null;
  resultImageUrl: string | null;
  status: AITryOnStatus;
  consentGiven: boolean;
  consentAt: string | null;
  processingTimeMs: number | null;
  cost: number | null;
  errorMessage: string | null;
  isSaved: boolean;
  suggestedServices: SuggestedServiceInfo[];
  createdAt: string;
  updatedAt?: string;
  avatarType?: HairstyleAvatarType;
}
