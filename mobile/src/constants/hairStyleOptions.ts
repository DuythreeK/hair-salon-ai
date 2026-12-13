export interface HairStyleOptionGroup {
  key: string;
  label: string;
  isColor?: boolean;
  values: string[];
}

export const HAIR_COLOR_SWATCHES: Record<string, string> = {
  'Đen': '#141414',
  'Nâu đen': '#2A1D17',
  'Nâu chocolate': '#4E3122',
  'Nâu hạt dẻ': '#6E4229',
  'Nâu khói': '#7A6E67',
  'Bạch kim': '#E8E3D9',
  'Vàng bạch kim': '#EFE9DA',
  'Vàng sáng': '#DFBE6F',
  'Vàng mật ong': '#C89B4F',
  'Xám khói': '#8D949E',
  'Đỏ rượu vang': '#6E1D2B',
};

const UNDERCUT_MODERN_OPTIONS: HairStyleOptionGroup[] = [
  {
    key: 'color',
    label: 'Màu tóc',
    isColor: true,
    values: ['Đen', 'Nâu đen', 'Nâu chocolate', 'Nâu khói', 'Bạch kim', 'Xám khói'],
  },
  {
    key: 'topLength',
    label: 'Độ dài phần tóc trên',
    values: ['Ngắn', 'Trung bình', 'Dài'],
  },
  {
    key: 'styling',
    label: 'Kiểu vuốt tóc',
    values: [
      'Vuốt ngược (Slick Back)',
      'Vuốt dựng (Quiff)',
      'Vuốt lệch (Side Swept)',
      'Textured',
    ],
  },
  {
    key: 'fade',
    label: 'Kiểu Fade hai bên',
    values: ['Low Fade', 'Mid Fade', 'High Fade', 'Skin Fade'],
  },
];

const LAYER_NAM_OPTIONS: HairStyleOptionGroup[] = [
  {
    key: 'color',
    label: 'Màu tóc',
    isColor: true,
    values: ['Đen', 'Nâu đen', 'Nâu chocolate', 'Nâu khói', 'Vàng sáng', 'Xám khói'],
  },
  {
    key: 'length',
    label: 'Độ dài tóc',
    values: ['Ngắn', 'Trung bình', 'Dài'],
  },
  {
    key: 'texture',
    label: 'Kết cấu tóc',
    values: ['Thẳng', 'Gợn sóng', 'Xoăn nhẹ'],
  },
  {
    key: 'bangs',
    label: 'Kiểu mái',
    values: ['Mái rũ', 'Mái bay', 'Mái ngố', 'Mái lệch', 'Không mái'],
  },
  {
    key: 'volume',
    label: 'Độ phồng',
    values: ['Tự nhiên', 'Phồng nhẹ', 'Phồng nhiều'],
  },
];

const LAYER_NU_XOAN_SONG_OPTIONS: HairStyleOptionGroup[] = [
  {
    key: 'color',
    label: 'Màu tóc',
    isColor: true,
    values: [
      'Đen',
      'Nâu chocolate',
      'Nâu hạt dẻ',
      'Nâu khói',
      'Vàng mật ong',
      'Đỏ rượu vang',
    ],
  },
  {
    key: 'length',
    label: 'Độ dài tóc',
    values: ['Ngang vai', 'Qua vai', 'Dài'],
  },
  {
    key: 'curl',
    label: 'Độ xoăn',
    values: ['Gợn sóng nhẹ', 'Sóng nước', 'Xoăn lọn lớn', 'Xoăn lọn nhỏ'],
  },
  {
    key: 'bangs',
    label: 'Kiểu mái',
    values: ['Mái bay', 'Mái thưa', 'Mái rèm', 'Mái lệch', 'Không mái'],
  },
  {
    key: 'volume',
    label: 'Độ phồng',
    values: ['Tự nhiên', 'Phồng nhẹ', 'Phồng nhiều'],
  },
];

const BOB_SHORT_OPTIONS: HairStyleOptionGroup[] = [
  {
    key: 'color',
    label: 'Màu tóc',
    isColor: true,
    values: [
      'Đen',
      'Nâu chocolate',
      'Nâu hạt dẻ',
      'Nâu khói',
      'Vàng sáng',
      'Đỏ rượu vang',
    ],
  },
  {
    key: 'length',
    label: 'Độ dài Bob',
    values: ['Bob ngang cằm', 'Bob ngang hàm', 'Bob ngang cổ'],
  },
  {
    key: 'texture',
    label: 'Kết cấu tóc',
    values: ['Thẳng', 'Gợn sóng', 'Xoăn nhẹ'],
  },
  {
    key: 'bangs',
    label: 'Kiểu mái',
    values: ['Mái bằng', 'Mái thưa', 'Mái bay', 'Mái lệch', 'Không mái'],
  },
  {
    key: 'bobStyle',
    label: 'Kiểu Bob',
    values: ['Blunt Bob', 'Layered Bob', 'A-Line Bob', 'Inverted Bob'],
  },
];

const MULLET_UNISEX_OPTIONS: HairStyleOptionGroup[] = [
  {
    key: 'color',
    label: 'Màu tóc',
    isColor: true,
    values: [
      'Đen',
      'Nâu chocolate',
      'Nâu khói',
      'Vàng bạch kim',
      'Đỏ rượu vang',
      'Xám khói',
    ],
  },
  {
    key: 'backLength',
    label: 'Độ dài phần tóc sau',
    values: ['Ngắn', 'Trung bình', 'Dài'],
  },
  {
    key: 'texture',
    label: 'Kết cấu tóc',
    values: ['Thẳng', 'Gợn sóng', 'Xoăn nhẹ'],
  },
  {
    key: 'bangs',
    label: 'Kiểu mái',
    values: ['Mái bằng', 'Mái thưa', 'Mái bay', 'Mái lệch', 'Không mái'],
  },
  {
    key: 'mulletStyle',
    label: 'Kiểu Mullet',
    values: ['Classic Mullet', 'Modern Mullet', 'Wolf Mullet', 'Shaggy Mullet'],
  },
];

const TOC_BUI_CAO_OPTIONS: HairStyleOptionGroup[] = [
  {
    key: 'color',
    label: 'Màu tóc',
    isColor: true,
    values: ['Đen', 'Nâu chocolate', 'Nâu hạt dẻ', 'Nâu khói', 'Vàng mật ong'],
  },
  {
    key: 'bunStyle',
    label: 'Kiểu búi',
    values: [
      'Búi gọn (Sleek Bun)',
      'Búi rối (Messy Bun)',
      'Búi xoắn (Twisted Bun)',
      'Búi phồng',
    ],
  },
  {
    key: 'bunHeight',
    label: 'Độ cao búi',
    values: ['Cao', 'Rất cao'],
  },
  {
    key: 'volume',
    label: 'Độ phồng',
    values: ['Búi gọn', 'Phồng nhẹ', 'Phồng nhiều'],
  },
  {
    key: 'bangs',
    label: 'Tóc mái / tóc con',
    values: ['Không mái', 'Mái bay', 'Hai lọn tóc mai', 'Mái thưa'],
  },
];

const TOC_FADE_NAM_OPTIONS: HairStyleOptionGroup[] = [
  {
    key: 'color',
    label: 'Màu tóc',
    isColor: true,
    values: ['Đen', 'Nâu đen', 'Nâu chocolate', 'Nâu khói', 'Bạch kim'],
  },
  {
    key: 'fade',
    label: 'Kiểu Fade',
    values: ['Low Fade', 'Mid Fade', 'High Fade', 'Skin Fade', 'Taper Fade'],
  },
  {
    key: 'topLength',
    label: 'Độ dài phần tóc trên',
    values: ['Rất ngắn', 'Ngắn', 'Trung bình', 'Dài'],
  },
  {
    key: 'topStyle',
    label: 'Kiểu tóc phía trên',
    values: ['Buzz Cut', 'Crew Cut', 'Textured Crop', 'Quiff', 'Side Part'],
  },
  {
    key: 'hairline',
    label: 'Đường viền tóc',
    values: ['Tự nhiên', 'Line Up', 'Sharp Edge'],
  },
];

const LAYER_NU_DAI_GON_SONG_OPTIONS: HairStyleOptionGroup[] = [
  {
    key: 'color',
    label: 'Màu tóc',
    isColor: true,
    values: [
      'Đen',
      'Nâu chocolate',
      'Nâu hạt dẻ',
      'Nâu khói',
      'Vàng mật ong',
      'Vàng bạch kim',
      'Đỏ rượu vang',
    ],
  },
  {
    key: 'length',
    label: 'Độ dài tóc',
    values: ['Dài ngang lưng', 'Dài qua lưng', 'Rất dài'],
  },
  {
    key: 'curl',
    label: 'Độ xoăn',
    values: ['Gợn sóng nhẹ', 'Sóng nước', 'Xoăn lọn lớn'],
  },
  {
    key: 'bangs',
    label: 'Kiểu mái',
    values: ['Mái bay', 'Mái rèm', 'Mái thưa', 'Mái lệch', 'Không mái'],
  },
  {
    key: 'volume',
    label: 'Độ phồng',
    values: ['Tự nhiên', 'Phồng nhẹ', 'Phồng nhiều'],
  },
];

/**
 * Trả về danh sách nhóm tùy chọn tương ứng với từng kiểu tóc
 */
export function getCustomizationOptionsForHairStyle(
  hairStyleName?: string | null,
): HairStyleOptionGroup[] {
  const lower = (hairStyleName || '').toLowerCase().trim();
  if (!lower) return [];

  if (lower.includes('undercut')) return UNDERCUT_MODERN_OPTIONS;
  if (lower.includes('fade')) return TOC_FADE_NAM_OPTIONS;
  if (lower.includes('bob')) return BOB_SHORT_OPTIONS;
  if (lower.includes('mullet')) return MULLET_UNISEX_OPTIONS;
  if (lower.includes('búi') || lower.includes('bui')) return TOC_BUI_CAO_OPTIONS;
  if (lower.includes('layer nam')) return LAYER_NAM_OPTIONS;
  if (
    lower.includes('dài gợn sóng') ||
    lower.includes('layer nữ dài') ||
    lower.includes('tóc dài gợn')
  ) {
    return LAYER_NU_DAI_GON_SONG_OPTIONS;
  }
  if (lower.includes('xoăn') || lower.includes('sóng') || lower.includes('layer')) {
    return LAYER_NU_XOAN_SONG_OPTIONS;
  }

  return LAYER_NU_XOAN_SONG_OPTIONS;
}

export interface OptionServiceRecommendation {
  optionKey: string;
  optionLabel: string;
  optionValue: string;
  suggestedLabel: string;
  keywords: string[];
}

/**
 * Ánh xạ các tùy chọn mở rộng (Màu tóc, Độ xoăn, Độ phồng, Fade, Kết cấu...) sang dịch vụ đề xuất tương ứng
 */
export function getServiceRecommendationsForOptions(
  customOptions?: Record<string, string> | null,
): OptionServiceRecommendation[] {
  if (!customOptions) return [];
  const results: OptionServiceRecommendation[] = [];

  for (const [key, rawValue] of Object.entries(customOptions)) {
    const val = (rawValue || '').trim();
    if (!val) continue;
    const lower = val.toLowerCase();

    if (key === 'color') {
      if (lower !== 'đen') {
        results.push({
          optionKey: key,
          optionLabel: 'Màu tóc',
          optionValue: val,
          suggestedLabel: 'Nhuộm tóc',
          keywords: ['nhuộm', 'nhuom'],
        });
        if (
          lower.includes('bạch kim') ||
          lower.includes('khói') ||
          lower.includes('vàng sáng')
        ) {
          results.push({
            optionKey: `${key}_care`,
            optionLabel: 'Tẩy / Nâng tông sáng',
            optionValue: val,
            suggestedLabel: 'Phục hồi / Dưỡng tóc',
            keywords: ['phục hồi', 'keratin', 'collagen', 'dưỡng', 'tẩy'],
          });
        }
      }
      continue;
    }

    if (key === 'curl' || key === 'texture') {
      if (
        lower.includes('xoăn') ||
        lower.includes('sóng') ||
        lower.includes('uốn')
      ) {
        results.push({
          optionKey: key,
          optionLabel: key === 'curl' ? 'Độ xoăn' : 'Kết cấu tóc',
          optionValue: val,
          suggestedLabel: 'Uốn tóc',
          keywords: ['uốn', 'xoăn'],
        });
      } else if (lower.includes('thẳng')) {
        results.push({
          optionKey: key,
          optionLabel: 'Kết cấu tóc',
          optionValue: val,
          suggestedLabel: 'Duỗi tóc',
          keywords: ['duỗi', 'ép'],
        });
      }
      continue;
    }

    if (key === 'volume') {
      if (lower.includes('phồng')) {
        results.push({
          optionKey: key,
          optionLabel: 'Độ phồng',
          optionValue: val,
          suggestedLabel: 'Uốn phồng / Tạo kiểu',
          keywords: ['uốn', 'tạo kiểu', 'phồng'],
        });
      }
      continue;
    }

    if (key === 'fade') {
      results.push({
        optionKey: key,
        optionLabel: 'Kiểu Fade',
        optionValue: val,
        suggestedLabel: 'Cắt tóc nam / Fade',
        keywords: ['cắt tóc nam', 'fade', 'cắt'],
      });
      continue;
    }

    if (key === 'styling') {
      results.push({
        optionKey: key,
        optionLabel: 'Kiểu vuốt / Tạo kiểu',
        optionValue: val,
        suggestedLabel: 'Tạo kiểu / Cắt tóc',
        keywords: ['tạo kiểu', 'cắt'],
      });
      continue;
    }

    if (key === 'bangs' && lower !== 'không mái') {
      results.push({
        optionKey: key,
        optionLabel: 'Kiểu mái',
        optionValue: val,
        suggestedLabel: 'Cắt tạo kiểu / Cắt mái',
        keywords: ['cắt'],
      });
    }
  }

  return results;
}
