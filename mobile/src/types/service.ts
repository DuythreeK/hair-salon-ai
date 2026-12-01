export type ServiceCategory =
  | 'all'
  | 'cut'
  | 'curl-straighten'
  | 'dye'
  | 'treatment'
  | 'shampoo'
  | 'styling';

export type ServiceIconType =
  | 'scissors'
  | 'barber'
  | 'curl'
  | 'dye'
  | 'treatment'
  | 'shower'
  | 'straighten'
  | 'party';

export interface ServiceItem {
  id: string;
  name: string;
  category: ServiceCategory;
  categoryName: string;
  durationMinutes: number;
  price: number;
  priceFormatted: string;
  iconType: ServiceIconType;
  imageUrl?: string;
  galleryImages?: string[];
  description?: string;
  isPopular?: boolean;
}

export interface CategoryOption {
  id: ServiceCategory;
  title: string;
}

export interface FilterState {
  searchQuery: string;
  selectedCategory: ServiceCategory;
  currentPage: number;
  itemsPerPage: number;
}
