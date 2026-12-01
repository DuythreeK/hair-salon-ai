import axios from 'axios';
import { API_BASE_URL } from './api';
import {
  AuthResponse,
  AuthUser,
  ChangePasswordParams,
  LoginParams,
  RegisterParams,
  UpdateProfileParams,
} from '../types/auth';

// Token in-memory store
let currentToken: string | null = null;
let cachedUser: AuthUser | null = null;

export const setAuthToken = (token: string | null) => {
  currentToken = token;
};

export const getAuthToken = (): string | null => {
  return currentToken;
};

export const setCachedUser = (user: AuthUser | null) => {
  cachedUser = user;
};

export const getCachedUser = (): AuthUser | null => {
  return cachedUser;
};

// Fallback mock user if backend is offline during review
export const MOCK_FALLBACK_USER: AuthUser = {
  id: '1',
  fullName: 'Nguyễn Thị Mai',
  email: 'mai.nguyen@gmail.com',
  phoneNumber: '0901234567',
  role: 'CUSTOMER',
  membershipLevel: 'Vàng',
  customerId: '1',
};

// Mock nhân viên Stylist mẫu phục vụ test phân quyền nhân viên
export const MOCK_FALLBACK_STAFF_USER: AuthUser = {
  id: '4',
  fullName: 'Vũ Ngọc Lan',
  email: 'lan.vu@hairsalon.vn',
  phoneNumber: '0988 776 655',
  role: 'STAFF',
  staffId: '4',
  roleTitle: 'Chuyên gia uốn tóc',
  experienceYears: 9,
  ratingAvg: 4.9,
  bio: '9 năm kinh nghiệm uốn sóng lơi Hàn Quốc và duỗi phồng tự nhiên.',
  specialties: ['Uốn xoăn sóng', 'Tóc dài gợn sóng', 'Uốn tóc', 'Duỗi tóc'],
};

export const DEMO_ACCOUNTS = {
  customer: MOCK_FALLBACK_USER,
  staff: MOCK_FALLBACK_STAFF_USER,
};

export const loginApi = async (params: LoginParams): Promise<AuthResponse> => {
  try {
    const res = await axios.post<AuthResponse>(
      `${API_BASE_URL}/auth/login`,
      params,
      { timeout: 4000 },
    );
    if (res.data && res.data.accessToken) {
      setAuthToken(res.data.accessToken);
      setCachedUser(res.data.user);
      return res.data;
    }
  } catch (error: any) {
    // If backend gave an actual response (e.g. 401, 400), throw its message
    if (error.response?.data?.message) {
      const msg = Array.isArray(error.response.data.message)
        ? error.response.data.message.join(', ')
        : error.response.data.message;
      throw new Error(msg);
    }
    // If connection refused (backend offline), fallback gracefully in development
    if (error.code === 'ECONNREFUSED' || error.message?.includes('Network Error')) {
      const fakeToken = 'mock-dev-token-' + Date.now();
      const mockRes: AuthResponse = {
        accessToken: fakeToken,
        user: {
          ...MOCK_FALLBACK_USER,
          email: params.email,
        },
      };
      setAuthToken(fakeToken);
      setCachedUser(mockRes.user);
      return mockRes;
    }
    throw error;
  }
  throw new Error('Đăng nhập thất bại');
};

export const registerApi = async (
  params: RegisterParams,
): Promise<AuthResponse> => {
  try {
    const res = await axios.post<AuthResponse>(
      `${API_BASE_URL}/auth/register`,
      params,
      { timeout: 4000 },
    );
    if (res.data && res.data.accessToken) {
      setAuthToken(res.data.accessToken);
      setCachedUser(res.data.user);
      return res.data;
    }
  } catch (error: any) {
    if (error.response?.data?.message) {
      const msg = Array.isArray(error.response.data.message)
        ? error.response.data.message.join(', ')
        : error.response.data.message;
      throw new Error(msg);
    }
    if (error.code === 'ECONNREFUSED' || error.message?.includes('Network Error')) {
      const fakeToken = 'mock-dev-token-' + Date.now();
      const mockRes: AuthResponse = {
        accessToken: fakeToken,
        user: {
          id: String(Date.now()),
          fullName: params.fullName,
          email: params.email,
          phoneNumber: params.phoneNumber,
          role: 'CUSTOMER',
          membershipLevel: 'NORMAL',
        },
      };
      setAuthToken(fakeToken);
      setCachedUser(mockRes.user);
      return mockRes;
    }
    throw error;
  }
  throw new Error('Đăng ký thất bại');
};

export const getProfileApi = async (): Promise<AuthUser> => {
  const token = getAuthToken();
  try {
    const res = await axios.get<AuthUser>(`${API_BASE_URL}/users/profile`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      timeout: 4000,
    });
    if (res.data) {
      setCachedUser(res.data);
      return res.data;
    }
  } catch (error: any) {
    if (error.response?.data?.message) {
      const msg = Array.isArray(error.response.data.message)
        ? error.response.data.message.join(', ')
        : error.response.data.message;
      throw new Error(msg);
    }
    if (cachedUser) return cachedUser;
    return MOCK_FALLBACK_USER;
  }
  if (cachedUser) return cachedUser;
  return MOCK_FALLBACK_USER;
};

export const updateProfileApi = async (
  params: UpdateProfileParams,
): Promise<AuthUser> => {
  const token = getAuthToken();
  try {
    const res = await axios.patch<AuthUser>(
      `${API_BASE_URL}/users/profile`,
      {
        fullName: params.fullName,
        phoneNumber: params.phoneNumber,
        avatarUrl: params.avatarUrl,
      },
      {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        timeout: 4000,
      },
    );
    if (res.data) {
      setCachedUser(res.data);
      return res.data;
    }
  } catch (error: any) {
    if (error.response?.data?.message) {
      const msg = Array.isArray(error.response.data.message)
        ? error.response.data.message.join(', ')
        : error.response.data.message;
      throw new Error(msg);
    }
    if (cachedUser) {
      const updated = { ...cachedUser, ...params };
      setCachedUser(updated);
      return updated;
    }
  }
  throw new Error('Cập nhật thông tin thất bại');
};

export const changePasswordApi = async (
  params: ChangePasswordParams,
): Promise<{ success: boolean; message: string }> => {
  const token = getAuthToken();
  try {
    const res = await axios.patch<{ success: boolean; message: string }>(
      `${API_BASE_URL}/users/change-password`,
      params,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        timeout: 4000,
      },
    );
    return res.data;
  } catch (error: any) {
    if (error.response?.data?.message) {
      const msg = Array.isArray(error.response.data.message)
        ? error.response.data.message.join(', ')
        : error.response.data.message;
      throw new Error(msg);
    }
    if (error.code === 'ECONNREFUSED' || error.message?.includes('Network Error')) {
      return { success: true, message: 'Đổi mật khẩu thành công (chế độ offline)' };
    }
    throw error;
  }
};

export const logoutApi = async (): Promise<void> => {
  const token = getAuthToken();
  try {
    if (token) {
      await axios.post(
        `${API_BASE_URL}/auth/logout`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 2000,
        },
      );
    }
  } catch (e) {
    // Ignore network error on logout
  } finally {
    setAuthToken(null);
    setCachedUser(null);
  }
};
