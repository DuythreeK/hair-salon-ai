export type AppointmentStatusType =
  | 'PENDING'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export interface StaffMember {
  id: string;
  userId?: string;
  fullName: string;
  email?: string;
  phoneNumber?: string;
  avatarUrl?: string | null;
  roleTitle: string;
  bio: string;
  experienceYears: number;
  ratingAvg: number;
  specialties: string[];
  matchPercentage: number;
  isSpecialtyMatched?: boolean;
  specialtyStatusText?: string;
  hasAvailableSlotToday?: boolean;
  availableSlotsCount?: number;
  availabilityStatusText?: string;
  avatarType:
    | 'layer'
    | 'bob'
    | 'pixie'
    | 'curly'
    | 'undercut'
    | 'bun'
    | 'long_wavy'
    | 'fade';
  hairColor: string;
  skinColor: string;
}

export interface TimeSlot {
  time: string;
  endTime: string;
  available: boolean;
  reason?: 'PAST_DATE' | 'PAST_TIME' | 'BOOKED' | 'STAFF_OFF' | 'OUT_OF_HOURS';
  availableStaffIds: string[];
}

export interface AvailableSlotsResult {
  date: string;
  staffId: string;
  durationMinutes: number;
  slots: TimeSlot[];
  isFromBackend: boolean;
}

export interface BookedServiceSummary {
  id: string;
  name: string;
  price: number;
  durationMinutes: number;
}

export interface AppointmentInvoiceSummary {
  id: string;
  subtotal: number;
  discount: number;
  amount: number;
  paymentStatus: 'UNPAID' | 'PAID' | 'REFUNDED';
  paidAt: string | null;
  payments: Array<{
    id: string;
    amount: number;
    paymentMethod: string;
    transactionCode: string | null;
  }>;
}

export interface AppointmentRecord {
  id: string;
  bookingCode: string;
  customerId: string;
  customerName: string;
  staffId: string;
  staffName: string;
  staffRole: string;
  staffRating: number;
  hairStyleId?: string | null;
  hairStyleName?: string | null;
  aiTryOnResultId?: string | null;
  aiTryOnResultImageUrl?: string | null;
  consultationNote?: string;
  appointmentDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  totalDurationMinutes: number;
  subtotalPrice: number;
  discountAmount: number;
  totalPrice: number;
  status: AppointmentStatusType;
  isNotificationRead?: boolean;
  services: BookedServiceSummary[];
  invoice?: AppointmentInvoiceSummary | null;
  note?: string;
  location: string;
  createdAt?: string;
}

export interface CreateAppointmentPayload {
  customerId?: string;
  serviceIds: string[];
  staffId: string; // ID nhân viên hoặc 'any'
  hairStyleId?: string | null;
  appointmentDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  discountAmount?: number;
  note?: string;
}
