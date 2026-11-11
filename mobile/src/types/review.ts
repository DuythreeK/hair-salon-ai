export interface ReviewItem {
  id: string;
  appointmentId: string;
  serviceId: string;
  serviceName: string;
  staffId: string;
  staffName: string;
  customerId: string;
  customerName?: string;
  serviceRating: number;
  staffRating: number;
  rating: number;
  tags: string[];
  comment: string;
  createdAt: string;
  appointmentDate?: string;
}

export interface CreateReviewPayload {
  appointmentId: string;
  customerId?: string;
  serviceRating: number;
  staffRating: number;
  rating?: number;
  tags: string[];
  comment: string;
  serviceId?: string;
  staffId?: string;
}

