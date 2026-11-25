import axios from 'axios';
import { Platform } from 'react-native';
import { ServiceCategory, ServiceIconType, ServiceItem } from '../types/service';
import { CATEGORIES, MOCK_SERVICES } from './mockData';

// Android emulator uses 10.0.2.2 to connect to host machine, iOS uses localhost
const DEFAULT_HOST = Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';
export const API_BASE_URL = DEFAULT_HOST;

export interface BackendService {
  id: string;
  name: string;
  category?: string | null;
  description?: string | null;
  price: number | string;
  durationMinutes: number;
  imageUrl?: string | null;
  isAvailable: number;
}

export interface FetchServicesParams {
  page?: number;
  limit?: number;
  category?: ServiceCategory;
  search?: string;
}

export interface FetchServicesResult {
  data: ServiceItem[];
  total: number;
  page: number;
  totalPages: number;
  isFromBackend: boolean;
}

const formatPrice = (price: number): string => {
  return price.toLocaleString('vi-VN') + 'đ';
};

const determineIconType = (category?: string | null, name: string = ''): ServiceIconType => {
  const lowerName = name.toLowerCase();
  if (lowerName.includes('nữ') && lowerName.includes('cắt')) return 'scissors';
  if (lowerName.includes('nam') && lowerName.includes('cắt')) return 'barber';
  if (lowerName.includes('uốn') || category === 'curl-straighten') {
    if (lowerName.includes('duỗi')) return 'straighten';
    return 'curl';
  }
  if (lowerName.includes('nhuộm') || category === 'dye') return 'dye';
  if (lowerName.includes('phục hồi') || lowerName.includes('dưỡng') || category === 'treatment') return 'treatment';
  if (lowerName.includes('gội') || category === 'shampoo') return 'shower';
  if (lowerName.includes('duỗi')) return 'straighten';
  if (lowerName.includes('tiệc') || lowerName.includes('dâu') || category === 'styling') return 'party';
  return 'scissors';
};

const getCategoryTitle = (categoryId?: string | null): string => {
  const cat = CATEGORIES.find((c) => c.id === categoryId);
  return cat ? cat.title : 'Khác';
};

export interface ServiceCategoryGroup {
  category: string;
  title: string;
  services: ServiceItem[];
}

const CATEGORY_ORDER: string[] = [
  'cut',
  'curl-straighten',
  'dye',
  'treatment',
  'shampoo',
  'styling',
];

export const groupServicesByCategory = (
  services: ServiceItem[],
): ServiceCategoryGroup[] => {
  const map = new Map<string, ServiceItem[]>();
  services.forEach((svc) => {
    const key = svc.category || 'other';
    const list = map.get(key);
    if (list) {
      list.push(svc);
    } else {
      map.set(key, [svc]);
    }
  });

  const keys = Array.from(map.keys()).sort((a, b) => {
    const idxA = CATEGORY_ORDER.indexOf(a);
    const idxB = CATEGORY_ORDER.indexOf(b);
    const orderA = idxA === -1 ? 999 : idxA;
    const orderB = idxB === -1 ? 999 : idxB;
    return orderA - orderB;
  });

  return keys.map((key) => ({
    category: key,
    title: getCategoryTitle(key),
    services: map.get(key) || [],
  }));
};

export const transformBackendService = (raw: BackendService): ServiceItem => {
  const priceNum = typeof raw.price === 'string' ? parseFloat(raw.price) : raw.price;
  const category = (raw.category as ServiceCategory) || 'cut';
  return {
    id: String(raw.id),
    name: raw.name,
    category,
    categoryName: getCategoryTitle(category),
    durationMinutes: raw.durationMinutes,
    price: priceNum,
    priceFormatted: formatPrice(priceNum),
    iconType: determineIconType(category, raw.name),
    description: raw.description || undefined,
  };
};

export const fetchServices = async (
  params: FetchServicesParams = {},
): Promise<FetchServicesResult> => {
  const { page = 1, limit = 8, category = 'all', search = '' } = params;

  try {
    const response = await axios.get(`${API_BASE_URL}/services`, {
      params: {
        page,
        limit,
        category: category !== 'all' ? category : undefined,
        search: search.trim() ? search.trim() : undefined,
      },
      timeout: 3000,
    });

    if (response.data && Array.isArray(response.data.data)) {
      const items = response.data.data.map(transformBackendService);
      return {
        data: items,
        total: response.data.total ?? items.length,
        page: response.data.page ?? page,
        totalPages: response.data.totalPages ?? 1,
        isFromBackend: true,
      };
    }
  } catch (error) {
    // If backend is not started or unreachable, fallback smoothly to seeded local data
    // console.log('Connecting to backend failed, using local seed dataset.');
  }

  // Local fallback filtering and pagination
  const filtered = MOCK_SERVICES.filter((item) => {
    const matchesCategory = category === 'all' || item.category === category;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      (item.description && item.description.toLowerCase().includes(q));
    return matchesCategory && matchesSearch;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startIndex = (page - 1) * limit;
  const pageData = filtered.slice(startIndex, startIndex + limit);

  return {
    data: pageData,
    total,
    page,
    totalPages,
    isFromBackend: false,
  };
};
