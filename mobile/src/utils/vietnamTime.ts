/**
 * Tiện ích chuẩn hóa ngày giờ theo múi giờ Việt Nam (Asia/Ho_Chi_Minh, UTC+7)
 * Hoạt động chính xác bất kể máy ảo Android hay thiết bị đang đặt ở múi giờ UTC hay múi giờ khác.
 */

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

const pad2 = (n: number): string => String(n).padStart(2, '0');

/**
 * Chuyển một mốc thời gian (Date | ISO string | timestamp) sang đối tượng Date đã cộng +7h
 * (sử dụng các hàm getUTC* để đọc ra đúng giờ Việt Nam)
 */
export function toVietnamShiftedDate(input?: Date | string | number | null): Date | null {
  const base =
    input === undefined || input === null ? new Date() : new Date(input);
  if (Number.isNaN(base.getTime())) return null;
  return new Date(base.getTime() + VN_OFFSET_MS);
}

/**
 * Trả về ngày hiện tại theo giờ Việt Nam (YYYY-MM-DD)
 */
export function getVietnamTodayStr(): string {
  const vn = toVietnamShiftedDate()!;
  return `${vn.getUTCFullYear()}-${pad2(vn.getUTCMonth() + 1)}-${pad2(
    vn.getUTCDate(),
  )}`;
}

/**
 * Trả về ngày cách hôm nay `offsetDays` ngày theo giờ Việt Nam (YYYY-MM-DD)
 */
export function getVietnamDateOffsetStr(offsetDays: number): string {
  const vn = new Date(Date.now() + VN_OFFSET_MS + offsetDays * 86400000);
  return `${vn.getUTCFullYear()}-${pad2(vn.getUTCMonth() + 1)}-${pad2(
    vn.getUTCDate(),
  )}`;
}

/**
 * Trả về tổng số phút hiện tại trong ngày theo giờ Việt Nam (0..1439)
 */
export function getVietnamNowMinutes(): number {
  const vn = toVietnamShiftedDate()!;
  return vn.getUTCHours() * 60 + vn.getUTCMinutes();
}

/**
 * Trả về thông tin chi tiết ngày theo offset từ hôm nay (giờ Việt Nam)
 */
export function getVietnamCalendarDay(offsetDays: number): {
  dateStr: string;
  dayOfWeek: number; // 0 = CN, 1 = T2 ... 6 = T7
  dayOfMonth: number;
  month: number;
  year: number;
} {
  const vn = new Date(Date.now() + VN_OFFSET_MS + offsetDays * 86400000);
  const year = vn.getUTCFullYear();
  const month = vn.getUTCMonth() + 1;
  const dayOfMonth = vn.getUTCDate();
  return {
    dateStr: `${year}-${pad2(month)}-${pad2(dayOfMonth)}`,
    dayOfWeek: vn.getUTCDay(),
    dayOfMonth,
    month,
    year,
  };
}

/**
 * Định dạng DD/MM/YYYY HH:mm theo giờ Việt Nam (UTC+7)
 */
export function formatVietnamDateTime(
  iso?: string | Date | null,
  fallback: string = '—',
): string {
  if (!iso) return fallback;
  const vn = toVietnamShiftedDate(iso);
  if (!vn) return typeof iso === 'string' ? iso : fallback;
  return `${pad2(vn.getUTCDate())}/${pad2(
    vn.getUTCMonth() + 1,
  )}/${vn.getUTCFullYear()} ${pad2(vn.getUTCHours())}:${pad2(
    vn.getUTCMinutes(),
  )}`;
}

/**
 * Định dạng DD/MM/YYYY theo giờ Việt Nam (UTC+7)
 */
export function formatVietnamDate(
  iso?: string | Date | null,
  fallback: string = '—',
): string {
  if (!iso) return fallback;
  if (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) {
    const [y, m, d] = iso.trim().split('-');
    return `${d}/${m}/${y}`;
  }
  const vn = toVietnamShiftedDate(iso);
  if (!vn) return typeof iso === 'string' ? iso : fallback;
  return `${pad2(vn.getUTCDate())}/${pad2(
    vn.getUTCMonth() + 1,
  )}/${vn.getUTCFullYear()}`;
}

/**
 * Định dạng HH:mm theo giờ Việt Nam (UTC+7)
 */
export function formatVietnamTime(
  iso?: string | Date | null,
  fallback: string = '',
): string {
  if (!iso) return fallback;
  const vn = toVietnamShiftedDate(iso);
  if (!vn) return fallback;
  return `${pad2(vn.getUTCHours())}:${pad2(vn.getUTCMinutes())}`;
}
