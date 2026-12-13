export type Language = 'en' | 'ur';

export type UserRole = 'admin' | 'rider' | 'customer';

export type VehicleType = 'motorcycle' | 'rickshaw';

export type OrderStatus =
  | 'pending'
  | 'scheduled_daytime'
  | 'assigned'
  | 'picked_up'
  | 'on_the_way'
  | 'completed'
  | 'cancelled';

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address: string;
  vehicleType?: VehicleType;
  role: UserRole;
}

export interface Rider {
  id: string;
  name: string;
  phone: string;
  vehicleType: VehicleType;
  active: boolean;
  lat: number;
  lng: number;
  locationUpdatedAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  category: string;
  itemsText: string;
  items: string[];
  vehicleType: VehicleType;
  deliveryAddress: string;
  deliveryLat: number;
  deliveryLng: number;
  distanceKm: number;
  deliveryFeePkr: number;
  notes: string;
  scheduledForDaytime: boolean;
  status: OrderStatus;
  assignedRiderId: string | null;
  assignedRiderName: string | null;
  assignedRiderPhone: string | null;
  assignedRiderVehicle: VehicleType | null;
  riderLat: number | null;
  riderLng: number | null;
  riderLocationUpdatedAt: number | null;
  completedByRiderId: string | null;
  completedByRiderName: string | null;
  completedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface ChatMessage {
  id: string;
  channelType: 'rider_fleet' | 'direct_support';
  participantId: string;
  participantName: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  messageType: 'text' | 'voice';
  text: string;
  audioDataUrl: string | null;
  audioDurationSec: number | null;
  createdAt: number;
}
