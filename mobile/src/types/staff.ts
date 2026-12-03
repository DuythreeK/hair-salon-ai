export interface SpecializedHairStyle {
  id: string;
  name: string;
  imageUrl?: string | null;
  avatarType?: string;
  description?: string | null;
  genderCategory?: string | null;
  priceFrom?: number | null;
  ratingAvg?: number | null;
}

export interface SpecializedService {
  id: string;
  name: string;
  category?: string | null;
  price: number;
  durationMinutes: number;
}

export interface StaffReview {
  id: string;
  customerName: string;
  customerAvatar?: string | null;
  rating: number;
  comment: string;
  createdAt?: string | Date;
}

export interface StaffItem {
  id: string;
  userId?: string;
  fullName: string;
  title: string;
  bio: string;
  email?: string;
  phoneNumber?: string;
  avatarUrl?: string | null;
  avatarType: 'minhanh' | 'quocbao' | 'thuha' | 'hoangnam' | 'ngoclan' | 'tuankiet' | 'default';
  experienceYears: number;
  ratingAvg: number;
  reviewCount: number;
  appointmentCount: string;
  availabilityStatusText?: string;
  specializedHairStyles: SpecializedHairStyle[];
  specializedServices?: SpecializedService[];
  recentReviews?: StaffReview[];
}

export interface StaffDetail extends StaffItem {
  hairStyles: SpecializedHairStyle[];
  recentReviews: StaffReview[];
}
