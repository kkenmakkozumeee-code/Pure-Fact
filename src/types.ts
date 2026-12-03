export type ProductCategory = 'shoes' | 'bag' | 'hat' | 'helmet';

export type OrderStatus =
  | 'order_received'
  | 'waiting_for_cleaning'
  | 'cleaning_in_progress'
  | 'quality_checking'
  | 'ready_for_pickup'
  | 'completed';

export type PaymentStatus = 'unpaid' | 'paid';

export type FulfillmentMethod = 'drop-off' | 'pickup';

export type WhatsAppTemplateType =
  | 'booking_confirmation'
  | 'order_received'
  | 'cleaning_in_progress'
  | 'order_completed'
  | 'ready_for_pickup';

export interface ServiceItem {
  id: string;
  category: ProductCategory;
  name: string;
  description: string;
  price: number;
  duration_label: string;
  is_placeholder_price: boolean;
  active: boolean;
  updated_at: string;
}

export interface ServiceAddon {
  id: string;
  category: ProductCategory;
  name: string;
  price: number;
  active: boolean;
  updated_at: string;
}

export interface SelectedAddonSummary {
  id: string;
  name: string;
  price: number;
}

export interface OrderStatusHistoryItem {
  id: number;
  order_id: string;
  status: OrderStatus;
  note: string | null;
  changed_at: string;
}

export interface OrderRecord {
  id: string;
  customer_name: string;
  whatsapp_phone: string;
  product_category: ProductCategory;
  service_id: string;
  service_name: string;
  unit_price: number;
  addons_total: number;
  addons: SelectedAddonSummary[];
  quantity: number;
  estimated_total: number;
  final_price: number | null;
  notes: string;
  dropoff_date: string;
  dropoff_time: string;
  fulfillment_method: FulfillmentMethod;
  pickup_location: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  loyalty_points_earned: number;
  whatsapp_dispatch_status: string;
  created_at: string;
  updated_at: string;
  paid_at: string | null;
  customer_total_points?: number;
  customer_completed_orders?: number;
  history?: OrderStatusHistoryItem[];
}

export interface WhatsAppLogRecord {
  id: number;
  order_id: string;
  template_type: WhatsAppTemplateType;
  recipient_phone: string;
  message_body: string;
  delivery_mode: 'cloud_api' | 'template_preview_manual';
  delivery_status: 'sent' | 'awaiting_api_config' | 'failed';
  provider_response: string | null;
  created_at: string;
  click_to_chat_url?: string;
}

export interface WhatsAppConfigStatus {
  cloudApiConfigured: boolean;
  hasAccessToken: boolean;
  hasPhoneNumberId: boolean;
  businessNumber: string;
  isPlaceholderNumber: boolean;
  requiredEnvVars: string[];
}

export interface CustomerReview {
  id: number;
  customer_name: string;
  order_id: string | null;
  service_category: string;
  rating: number;
  comment: string;
  verified_order: boolean;
  created_at: string;
}

export interface BusinessSettings {
  whatsapp_business_number: string;
  instagram_handle: string;
  operating_hours: string;
  business_address: string;
  promo_notice: string;
  is_placeholder_contact: boolean;
}

export interface DailyRevenuePoint {
  date: string;
  revenue: number;
  transactions: number;
}

export interface AdminDashboardSummary {
  todayDate: string;
  todayRealizedRevenue: number;
  todayPaidTransactions: number;
  todayIncomingOrders: number;
  activeProcessingOrders: number;
  completedOrdersTotal: number;
  totalRealizedRevenue: number;
  pendingPipelineValue: number;
  pendingUnpaidCount: number;
  statusBreakdown: Record<OrderStatus, number>;
  dailySeries: DailyRevenuePoint[];
  recentPaidTransactions: OrderRecord[];
  whatsappConfig: WhatsAppConfigStatus;
}

export interface LoyaltyLookupResult {
  phone: string;
  totalPoints: number;
  completedOrders: number;
  activeOrders: number;
  orders: Array<{
    id: string;
    service_name: string;
    status: OrderStatus;
    payment_status: PaymentStatus;
    loyalty_points_earned: number;
    created_at: string;
  }>;
}

export const ORDER_STATUS_STEPS: Array<{
  key: OrderStatus;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    key: 'order_received',
    label: 'Order Received',
    shortLabel: 'Received',
    description: 'Booking logged and awaiting item drop-off or pickup handoff.',
  },
  {
    key: 'waiting_for_cleaning',
    label: 'Waiting for Cleaning',
    shortLabel: 'In Queue',
    description: 'Items inspected and queued for specialized treatment.',
  },
  {
    key: 'cleaning_in_progress',
    label: 'Cleaning in Progress',
    shortLabel: 'Cleaning',
    description: 'Active deep-cleaning, conditioning, and sanitization underway.',
  },
  {
    key: 'quality_checking',
    label: 'Quality Checking',
    shortLabel: 'QC Check',
    description: 'Final inspection for stain removal, dryness, and finish.',
  },
  {
    key: 'ready_for_pickup',
    label: 'Ready for Pickup',
    shortLabel: 'Ready',
    description: 'Fresh, packed, and ready for collection or campus delivery.',
  },
  {
    key: 'completed',
    label: 'Completed',
    shortLabel: 'Completed',
    description: 'Items handed over and order finalized.',
  },
];

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
