import { q, supabase } from './supabase';

export type Line = { variant_id: string; product_id: string; name: string; variant_label: string; image_url: string | null;
  quantity: number; stock: number; available: boolean; unit_price: number; line_total: number };
export type Quote = { currency: string; lines: Line[]; subtotal: number; savings: number; discount: number; delivery_fee: number | null;
  total: number; problems: string[]; delivery_options: { method_id: string; name: string; description: string; fee: number; min_days: number; max_days: number; pickup?: boolean }[] };

/** All totals come from the server; the app never calculates prices itself. */
export const getQuote = (location: string, district?: string, method?: string, coupon?: string) =>
  q<Quote>(supabase.rpc('quote_cart', { p_location: location, p_district: district ?? null, p_method: method ?? null, p_coupon: coupon || null }));
