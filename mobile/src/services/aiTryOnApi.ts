import axios from 'axios';
import { API_BASE_URL } from './api';
import { getAuthToken, getCachedUser } from './authApi';
import { MOCK_HAIRSTYLES } from './mockHairstyles';
import {
  AITryOnResultRecord,
  HairGender,
  HairStyleItem,
  HairstyleAvatarType,
  SelectedPortraitFile,
  UploadedPortraitInfo,
} from '../types/hairstyle';
import { ServiceCategory, ServiceItem } from '../types/service';

export const MAX_PORTRAIT_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const ALLOWED_MIME_LIST = ['image/jpeg', 'image/jpg', 'image/png'];
const ALLOWED_EXT_REGEX = /\.(jpe?g|png)$/i;

export type AITryOnErrorCode =
  | 'INVALID_FILE'
  | 'UNSUITABLE_IMAGE'
  | 'AI_TIMEOUT'
  | 'RATE_LIMITED'
  | 'AI_NOT_CONFIGURED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'AI_ERROR';

export class AITryOnServiceError extends Error {
  code: AITryOnErrorCode;
  statusCode?: number;

  constructor(message: string, code: AITryOnErrorCode, statusCode?: number) {
    super(message);
    this.name = 'AITryOnServiceError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

function buildAuthHeaders(): Record<string, string> {
  const token = getAuthToken();
  const user = getCachedUser();
  const headers: Record<string, string> = {
    'x-user-id': String(user?.customerId || user?.id || '1'),
  };
  if (token && !token.startsWith('mock-dev-token-')) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^(https?:\/\/|data:|file:)/i.test(url)) {
    // Convert Cloudinary .webp URLs to .jpg on-the-fly for reliable Android/4G decoding
    if (url.includes('res.cloudinary.com') && /\.webp(\?.*)?$/i.test(url)) {
      return url.replace(/\.webp(\?.*)?$/i, '.jpg$1');
    }
    return url;
  }
  const prefix = url.startsWith('/') ? '' : '/';
  return `${API_BASE_URL}${prefix}${url}`;
}

export function inferAvatarTypeFromName(
  name: string = '',
  gender?: string,
): HairstyleAvatarType {
  const lower = name.toLowerCase();
  if (lower.includes('bob')) return 'bob_ngan';
  if (lower.includes('pixie')) return 'pixie';
  if (lower.includes('xoăn') || lower.includes('uốn')) return 'uon_xoan_song';
  if (lower.includes('undercut')) return 'undercut';
  if (lower.includes('búi')) return 'bui_cao';
  if (lower.includes('dài') || lower.includes('gợn')) return 'toc_dai_gon_song';
  if (lower.includes('fade')) return 'fade_nam';
  if (gender === 'MALE') return 'undercut';
  return 'layer_nu';
}

function transformBackendHairStyle(
  raw: Record<string, unknown>,
  index: number,
): HairStyleItem {
  const name = String(raw.name || 'Kiểu tóc Salon');
  const genderCategory = (String(raw.genderCategory || 'FEMALE').toUpperCase() as HairGender);

  const matchedPreset =
    MOCK_HAIRSTYLES.find(
      (m) =>
        m.id === String(raw.id) ||
        m.name.toLowerCase() === name.toLowerCase() ||
        name.toLowerCase().includes(m.name.toLowerCase()),
    ) || MOCK_HAIRSTYLES[index % MOCK_HAIRSTYLES.length];

  const genderLabel =
    genderCategory === 'MALE'
      ? 'Nam'
      : genderCategory === 'UNISEX'
      ? 'Unisex'
      : 'Nữ';

  const formatVnd = (price: number): string =>
    `${Math.round(price).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ`;

  const backendRelatedServices: ServiceItem[] = Array.isArray(raw.relatedServices)
    ? raw.relatedServices
        .filter((s: any) => s && typeof s === 'object' && s.name)
        .map((s: any): ServiceItem => {
          const priceNum = Number(s.price) || 0;
          const category = (s.category || 'cut') as ServiceCategory;
          return {
            id: String(s.id),
            name: String(s.name),
            category,
            categoryName: String(s.category || 'Dịch vụ'),
            durationMinutes: Number(s.durationMinutes) || 45,
            price: priceNum,
            priceFormatted: formatVnd(priceNum),
            iconType: 'scissors',
            description: s.description ? String(s.description) : undefined,
          };
        })
    : [];

  const minServicePrice =
    backendRelatedServices.length > 0
      ? Math.min(...backendRelatedServices.map((s) => s.price).filter((p) => p > 0))
      : matchedPreset.priceFrom;

  return {
    ...matchedPreset,
    id: String(raw.id),
    name,
    genderCategory,
    genderLabel,
    subtitle: `${genderLabel} · ${matchedPreset.lengthLabel}`,
    tagLabel: `Tóc ${genderLabel.toLowerCase()} · ${matchedPreset.lengthLabel}`,
    priceFrom: Number.isFinite(minServicePrice) ? minServicePrice : matchedPreset.priceFrom,
    priceFromFormatted: Number.isFinite(minServicePrice)
      ? formatVnd(minServicePrice)
      : matchedPreset.priceFromFormatted,
    description:
      typeof raw.description === 'string' && raw.description.trim() !== ''
        ? raw.description
        : matchedPreset.description,
    imageUrl:
      typeof raw.imageUrl === 'string' && raw.imageUrl.trim() !== ''
        ? (resolveMediaUrl(raw.imageUrl.trim()) || undefined)
        : undefined,
    avatarType: inferAvatarTypeFromName(name, genderCategory),
    relatedServices:
      backendRelatedServices.length > 0
        ? backendRelatedServices.map((s) => s.name)
        : matchedPreset.relatedServices,
    relatedServiceItems:
      backendRelatedServices.length > 0 ? backendRelatedServices : undefined,
  };
}

function normalizeTryOnRecord(raw: AITryOnResultRecord): AITryOnResultRecord {
  return {
    ...raw,
    id: String(raw.id),
    customerId: String(raw.customerId),
    hairStyleId: String(raw.hairStyleId),
    originalImageUrl:
      resolveMediaUrl(raw.originalImageUrl) || raw.originalImageUrl,
    resultImageUrl: resolveMediaUrl(raw.resultImageUrl) || null,
    avatarType:
      raw.avatarType ||
      inferAvatarTypeFromName(raw.hairStyleName, raw.genderCategory),
    suggestedServices: Array.isArray(raw.suggestedServices)
      ? raw.suggestedServices
      : [],
  };
}

function parseAxiosError(error: unknown, fallbackMessage: string): never {
  if (error instanceof AITryOnServiceError) {
    throw error;
  }

  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const rawMsg = error.response?.data?.message;
    const serverMessage = Array.isArray(rawMsg)
      ? rawMsg.join(', ')
      : typeof rawMsg === 'string'
      ? rawMsg
      : undefined;

    if (error.code === 'ECONNABORTED' || error.message?.toLowerCase().includes('timeout')) {
      throw new AITryOnServiceError(
        serverMessage || 'Quá thời gian xử lý từ dịch vụ AI. Vui lòng thử lại.',
        'AI_TIMEOUT',
        504,
      );
    }

    if (status === 401) {
      throw new AITryOnServiceError(
        serverMessage || 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.',
        'UNAUTHORIZED',
        401,
      );
    }

    if (status === 403) {
      throw new AITryOnServiceError(
        serverMessage || 'Bạn không có quyền truy cập dữ liệu này.',
        'FORBIDDEN',
        403,
      );
    }

    if (status === 413 || status === 415) {
      throw new AITryOnServiceError(
        serverMessage || 'Ảnh tải lên không hợp lệ (chỉ nhận JPG/PNG tối đa 10MB).',
        'INVALID_FILE',
        status,
      );
    }

    if (status === 422) {
      throw new AITryOnServiceError(
        serverMessage ||
          'Ảnh chân dung không phù hợp hoặc không rõ khuôn mặt. Vui lòng chọn ảnh chụp chính diện, đủ sáng.',
        'UNSUITABLE_IMAGE',
        422,
      );
    }

    if (status === 429) {
      throw new AITryOnServiceError(
        serverMessage ||
          'Bạn đã gửi quá nhiều yêu cầu thử kiểu tóc liên tiếp. Vui lòng đợi ít phút.',
        'RATE_LIMITED',
        429,
      );
    }

    if (status === 503) {
      throw new AITryOnServiceError(
        serverMessage ||
          'Dịch vụ AI thử kiểu tóc hiện chưa được cấu hình API Key trên máy chủ.',
        'AI_NOT_CONFIGURED',
        503,
      );
    }

    if (status === 504) {
      throw new AITryOnServiceError(
        serverMessage || 'Dịch vụ AI phản hồi quá thời gian quy định.',
        'AI_TIMEOUT',
        504,
      );
    }

    throw new AITryOnServiceError(
      serverMessage || fallbackMessage,
      'AI_ERROR',
      status,
    );
  }

  const msg = error instanceof Error ? error.message : fallbackMessage;
  throw new AITryOnServiceError(msg, 'AI_ERROR');
}

/**
 * Kiểm tra định dạng JPG/JPEG/PNG và dung lượng ảnh (<= 10MB) trên Mobile trước khi upload
 */
export function validatePortraitBeforeUpload(file: SelectedPortraitFile): {
  valid: boolean;
  error?: string;
} {
  if (!file || !file.uri) {
    return {
      valid: false,
      error: 'Vui lòng chọn hoặc chụp một bức ảnh chân dung.',
    };
  }

  const mime = (file.mimeType || '').trim().toLowerCase();
  if (!ALLOWED_MIME_LIST.includes(mime)) {
    return {
      valid: false,
      error: 'Định dạng ảnh không hợp lệ. Chỉ chấp nhận ảnh JPG/JPEG hoặc PNG.',
    };
  }

  if (file.fileName && !ALLOWED_EXT_REGEX.test(file.fileName)) {
    return {
      valid: false,
      error: 'Tệp ảnh phải có phần mở rộng .jpg, .jpeg hoặc .png.',
    };
  }

  const isLocalNativeFile =
    file.uri.startsWith('file://') ||
    file.uri.startsWith('content://') ||
    file.uri.startsWith('/');

  if (!isLocalNativeFile && (!file.fileSize || file.fileSize <= 0)) {
    return {
      valid: false,
      error: 'Tệp ảnh bị trống hoặc không đọc được dung lượng.',
    };
  }

  if (file.fileSize && file.fileSize > MAX_PORTRAIT_SIZE_BYTES) {
    const sizeMb = (file.fileSize / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `Dung lượng ảnh (${sizeMb}MB) vượt quá giới hạn tối đa 10MB. Vui lòng chọn ảnh nhỏ hơn.`,
    };
  }

  return { valid: true };
}

/**
 * Lấy danh sách kiểu tóc từ API Backend (GET /hair-styles)
 */
export async function fetchHairStylesApi(
  gender?: string,
): Promise<HairStyleItem[]> {
  try {
    const response = await axios.get(`${API_BASE_URL}/hair-styles`, {
      params: gender && gender !== 'all' ? { gender } : undefined,
      timeout: 8000,
    });

    if (Array.isArray(response.data)) {
      return response.data.map((item: Record<string, unknown>, idx: number) =>
        transformBackendHairStyle(item, idx),
      );
    }
  } catch {
    // Trả về danh sách rỗng để giao diện hiển thị trạng thái tải lại thay vì dữ liệu mock
  }
  return [];
}

/**
 * Upload ảnh cá nhân lên Backend (POST /ai-try-on-results/upload)
 * - Ảnh thật từ Camera/Thư viện (file://, content://): gửi multipart/form-data trực tiếp qua fetch (nhanh, nhẹ RAM, tránh raw-body timeout)
 * - Ảnh mẫu Demo (data: + base64): gửi JSON base64
 */
export async function uploadPortraitApi(
  file: SelectedPortraitFile,
): Promise<UploadedPortraitInfo> {
  const check = validatePortraitBeforeUpload(file);
  if (!check.valid) {
    throw new AITryOnServiceError(
      check.error || 'Ảnh không hợp lệ.',
      'INVALID_FILE',
      400,
    );
  }

  // Ưu tiên gửi trực tiếp qua axios khi đã có base64 nén gọn (768px / 0.75 ~ 80-150KB)
  // để tránh độ trễ fail-rồi-fallback của fetch + FormData trên một số máy Android.
  if (file.base64) {
    try {
      const headers = buildAuthHeaders();
      const response = await axios.post<UploadedPortraitInfo>(
        `${API_BASE_URL}/ai-try-on-results/upload`,
        {
          imageBase64: file.base64,
          mimeType: file.mimeType,
        },
        {
          headers,
          timeout: 25000,
        },
      );

      const data = response.data;
      return {
        ...data,
        signedUrl: resolveMediaUrl(data.signedUrl) || data.signedUrl,
      };
    } catch (error: unknown) {
      if (axios.isAxiosError(error) && !error.response) {
        throw new AITryOnServiceError(
          'Không thể kết nối tới máy chủ Backend. Vui lòng kiểm tra server Backend đang chạy và thử lại.',
          'AI_ERROR',
        );
      }
      parseAxiosError(error, 'Không thể tải ảnh lên máy chủ. Vui lòng thử lại.');
    }
  }

  const isLocalNativeFile =
    file.uri.startsWith('file://') ||
    file.uri.startsWith('content://') ||
    file.uri.startsWith('/');

  if (isLocalNativeFile) {
    try {
      const headers: Record<string, string> = {
        ...buildAuthHeaders(),
        Accept: 'application/json',
      };
      const normalizedUri =
        file.uri.startsWith('/') ? `file://${file.uri}` : file.uri;
      const formData = new FormData();
      formData.append('image', {
        uri: normalizedUri,
        name: file.fileName || `portrait_${Date.now()}.jpg`,
        type: file.mimeType || 'image/jpeg',
      } as unknown as Blob);

      const response = await fetch(`${API_BASE_URL}/ai-try-on-results/upload`, {
        method: 'POST',
        headers,
        body: formData,
      });

      const rawText = await response.text();
      let parsedBody: any = null;
      try {
        parsedBody = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsedBody = null;
      }

      if (!response.ok) {
        const rawMsg = parsedBody?.message;
        const serverMessage = Array.isArray(rawMsg)
          ? rawMsg.join(', ')
          : typeof rawMsg === 'string'
          ? rawMsg
          : undefined;
        throw new AITryOnServiceError(
          serverMessage || 'Không thể tải ảnh lên máy chủ. Vui lòng thử lại.',
          'AI_ERROR',
          response.status,
        );
      }

      const data = parsedBody as UploadedPortraitInfo;
      return {
        ...data,
        signedUrl: resolveMediaUrl(data.signedUrl) || data.signedUrl,
      };
    } catch (error: unknown) {
      if (error instanceof AITryOnServiceError) {
        throw error;
      }
      throw new AITryOnServiceError(
        'Không thể kết nối tới máy chủ để tải ảnh lên. Vui lòng kiểm tra Backend đã chạy chưa và thử lại.',
        'AI_ERROR',
      );
    }
  }

  throw new AITryOnServiceError(
    'Không đọc được dữ liệu ảnh để tải lên. Vui lòng chọn ảnh khác.',
    'INVALID_FILE',
    400,
  );
}

/**
 * Xóa ảnh đã upload trên máy chủ khi người dùng đổi/xóa ảnh trước khi gửi AI
 */
export async function deleteUploadedPortraitApi(
  imageKey: string,
): Promise<void> {
  if (!imageKey) return;
  const filename = imageKey.split('/').pop() || imageKey;
  try {
    await axios.delete(
      `${API_BASE_URL}/ai-try-on-results/upload/${encodeURIComponent(filename)}`,
      {
        headers: buildAuthHeaders(),
        timeout: 5000,
      },
    );
  } catch {
    // Ignore draft cleanup network error
  }
}

/**
 * Gửi yêu cầu thử kiểu tóc bằng AI tới Backend (POST /ai-try-on-results/try-on)
 * Không giả lập kết quả tĩnh khi AI lỗi hoặc chưa cấu hình
 */
export async function executeAITryOnApi(params: {
  hairStyleId: string;
  imageKey?: string;
  imageBase64?: string;
  consentGiven: boolean;
  hairStyleName?: string;
  customizationOptions?: Record<string, string>;
}): Promise<AITryOnResultRecord> {
  if (params.consentGiven !== true) {
    throw new AITryOnServiceError(
      'Bạn cần tích chọn đồng ý sử dụng ảnh cá nhân để xử lý bằng AI trước khi tiếp tục.',
      'INVALID_FILE',
      400,
    );
  }

  try {
    const response = await axios.post<AITryOnResultRecord>(
      `${API_BASE_URL}/ai-try-on-results/try-on`,
      {
        hairStyleId: String(params.hairStyleId),
        imageKey: params.imageKey,
        imageBase64: params.imageBase64,
        consentGiven: params.consentGiven,
        hairStyleName: params.hairStyleName,
        customizationOptions:
          params.customizationOptions &&
          Object.keys(params.customizationOptions).length > 0
            ? params.customizationOptions
            : undefined,
      },
      {
        headers: buildAuthHeaders(),
        timeout: 75000,
      },
    );

    return normalizeTryOnRecord(response.data);
  } catch (error: unknown) {
    parseAxiosError(
      error,
      'Quá trình xử lý ảnh AI không thành công. Vui lòng thử lại sau.',
    );
  }
}

/**
 * Lưu kết quả thử kiểu tóc vào trang cá nhân (PATCH /ai-try-on-results/:id/save)
 */
export async function saveAITryOnResultApi(
  resultId: string,
): Promise<AITryOnResultRecord> {
  try {
    const response = await axios.patch<AITryOnResultRecord>(
      `${API_BASE_URL}/ai-try-on-results/${encodeURIComponent(resultId)}/save`,
      {},
      {
        headers: buildAuthHeaders(),
        timeout: 6000,
      },
    );
    return normalizeTryOnRecord(response.data);
  } catch (error: unknown) {
    parseAxiosError(error, 'Không thể lưu kết quả thử kiểu tóc.');
  }
}

/**
 * Lấy danh sách lịch sử thử kiểu tóc của người dùng đang đăng nhập
 */
export async function fetchAITryOnHistoryApi(
  savedOnly: boolean = false,
): Promise<AITryOnResultRecord[]> {
  try {
    const response = await axios.get<AITryOnResultRecord[]>(
      `${API_BASE_URL}/ai-try-on-results/my-history`,
      {
        params: savedOnly ? { savedOnly: 'true' } : undefined,
        headers: buildAuthHeaders(),
        timeout: 6000,
      },
    );
    if (Array.isArray(response.data)) {
      return response.data.map(normalizeTryOnRecord);
    }
    return [];
  } catch (error: unknown) {
    parseAxiosError(error, 'Không thể tải lịch sử thử kiểu tóc AI.');
  }
}

/**
 * Lấy chi tiết 1 kết quả thử kiểu tóc theo ID
 */
export async function fetchAITryOnDetailApi(
  resultId: string,
): Promise<AITryOnResultRecord> {
  try {
    const response = await axios.get<AITryOnResultRecord>(
      `${API_BASE_URL}/ai-try-on-results/${encodeURIComponent(resultId)}`,
      {
        headers: buildAuthHeaders(),
        timeout: 6000,
      },
    );
    return normalizeTryOnRecord(response.data);
  } catch (error: unknown) {
    parseAxiosError(error, 'Không thể tải chi tiết kết quả thử kiểu tóc.');
  }
}

/**
 * Xóa một kết quả thử kiểu tóc khỏi lịch sử và xóa tệp ảnh liên quan
 */
export async function deleteAITryOnResultApi(resultId: string): Promise<void> {
  try {
    await axios.delete(
      `${API_BASE_URL}/ai-try-on-results/${encodeURIComponent(resultId)}`,
      {
        headers: buildAuthHeaders(),
        timeout: 6000,
      },
    );
  } catch (error: unknown) {
    parseAxiosError(error, 'Không thể xóa kết quả thử kiểu tóc.');
  }
}

