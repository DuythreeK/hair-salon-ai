export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: 'CUSTOMER' | 'STAFF' | 'ADMIN';
  avatarUrl?: string | null;
  membershipLevel?: string;
  customerId?: string;
  staffId?: string;
  roleTitle?: string;
  experienceYears?: number;
  ratingAvg?: number;
  bio?: string;
  specialties?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

export interface RegisterParams {
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
}

export interface LoginParams {
  email: string;
  password: string;
}

export interface UpdateProfileParams {
  fullName?: string;
  phoneNumber?: string;
  avatarUrl?: string;
  // Local profile fields (represented in mockup 04_thong_tin_ca_nhan)
  birthDate?: string;
  address?: string;
}

export interface ChangePasswordParams {
  currentPassword: string;
  newPassword: string;
}
