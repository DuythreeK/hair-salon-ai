export interface SpecializedHairStyle {
  id: string;
  name: string;
  imageUrl?: string;
  avatarType?: string;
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
  avatarUrl?: string | null;
  avatarType: 'minhanh' | 'quocbao' | 'thuha' | 'hoangnam' | 'ngoclan' | 'tuankiet' | 'default';
  experienceYears: number;
  ratingAvg: number;
  reviewCount: number;
  appointmentCount: string;
  specializedHairStyles: SpecializedHairStyle[];
}

export interface StaffDetail extends StaffItem {
  email?: string;
  phoneNumber?: string;
  hairStyles: Array<{
    id: string;
    name: string;
    imageUrl: string;
    avatarType?: string;
    genderCategory?: string;
  }>;
  recentReviews: StaffReview[];
}
