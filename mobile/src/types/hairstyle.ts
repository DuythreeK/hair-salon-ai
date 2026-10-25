export type HairGender = 'MALE' | 'FEMALE' | 'UNISEX';
export type HairLength = 'SHORT' | 'MEDIUM' | 'LONG';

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
  avatarType:
    | 'layer_nu'
    | 'bob_ngan'
    | 'pixie'
    | 'uon_xoan_song'
    | 'undercut'
    | 'bui_cao'
    | 'toc_dai_gon_song'
    | 'fade_nam';
  relatedServices: string[];
  experiencedStaff: StylistInfo[];
}

export type HairStyleFilter = 'all' | 'female' | 'male' | 'long' | 'short';

export interface HairFilterTab {
  id: HairStyleFilter;
  title: string;
}
