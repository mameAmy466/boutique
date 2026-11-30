// Sous-ensemble des types de l'API Laravel (voir admin-web/src/api/types.ts).
export type RoleSlug = 'super_admin' | 'admin_boutique' | 'caissier';

export interface Shop {
  id: number;
  name: string;
  code: string;
  low_stock_alert_threshold: number;
}

export interface User {
  id: number;
  name: string;
  email: string;
  shop_id: number | null;
  role: { id: number; name: string; slug: RoleSlug } | null;
  shop: Shop | null;
}

export interface Product {
  id: number;
  name: string;
  reference: string;
  unit: string;
  min_stock: number;
  status: 'active' | 'inactive';
  image_url: string | null;
  category?: { id: number; name: string } | null;
}

export interface ProductBatch {
  id: number;
  batch_code: string;
  product_id: number;
  shop_id: number;
  purchase_cost: string;
  cost_price: string;
  min_price: string;
  quantity_received: number;
  quantity_available: number;
  received_at: string;
  product?: Product;
  shop?: Shop;
}

export interface CashRegister {
  id: number;
  shop_id: number;
  name: string;
  shop?: Shop;
}

export interface CashSession {
  id: number;
  cash_register_id: number;
  user_id: number;
  opening_amount: string;
  opened_at: string;
  closing_amount: string | null;
  expected_amount: string | null;
  difference: string | null;
  closed_at: string | null;
  status: 'open' | 'closed';
  cash_register?: CashRegister & { shop?: Shop };
  user?: Pick<User, 'id' | 'name'>;
  sales_count?: number;
  sales_sum_total?: string | null;
}

export type PaymentMethod = 'cash' | 'card' | 'wave' | 'orange_money' | 'free_money' | 'transfer' | 'other';

export interface SaleItem {
  id: number;
  product_batch_id: number;
  quantity: number;
  unit_price: string;
  line_total: string;
  product_batch?: ProductBatch;
}

export interface Sale {
  id: number;
  sale_number: string;
  shop_id: number;
  user_id: number;
  customer_name: string | null;
  subtotal: string;
  discount: string;
  total: string;
  tax_rate: string;
  tax_amount: number;
  payment_method: PaymentMethod;
  status: 'completed' | 'cancelled' | 'returned' | 'partially_returned';
  created_at: string;
  cancellation_reason?: string | null;
  items?: SaleItem[];
  invoice?: { invoice_number: string } | null;
  user?: Pick<User, 'id' | 'name'>;
}

export interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
}

export interface DashboardFigures {
  revenue: { today: number; this_week: number; this_month: number; this_year: number };
  gross_profit: number;
  stock: { value: number; out_of_stock_batches: number };
  cash_sessions: { open: number };
  alerts: { low_stock: number; out_of_stock: number };
  shop?: { id: number; name: string; code: string };
  sales_trend: { date: string; total: number }[];
  top_products: { product_id: number; name: string; quantity: number; revenue: number }[];
}

export interface ApiErrorBody {
  message: string;
  errors?: Record<string, string[]>;
  min_price?: number;
  attempted_price?: number;
  available?: number;
  requested?: number;
}
