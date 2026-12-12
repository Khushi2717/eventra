export type Role = "user" | "admin";
export interface User { id: number; name: string; email: string; role: Role }
export const CATEGORIES = ["concert", "conference", "sports", "theatre", "festival", "workshop"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface EventItem {
  id: number; code: string; name: string; venue: string; category: Category;
  starts_at: string; ticket_price: string; seats_available: number;
  description: string | null; image_url: string | null;
  is_sold_out: boolean; has_started: boolean;
}
export interface Booking {
  id: number; reference: string; tickets: number; unit_price: string; total_price: string;
  status: "confirmed" | "cancelled"; booked_at: string; cancelled_at: string | null; event: EventItem;
}
export interface EventInput {
  code: string; name: string; venue: string; category: Category; starts_at: string;
  ticket_price: string; seats_available: number; description: string | null; image_url: string | null;
}
export interface EventStat { id: number; code: string; name: string; seats_available: number; tickets_sold: number; revenue: string }
export interface AdminStats {
  total_events: number; total_users: number; confirmed_bookings: number; cancelled_bookings: number;
  tickets_sold: number; revenue: string; events: EventStat[];
}
export interface EventFilters {
  q?: string; category?: string; date_from?: string; date_to?: string; min_price?: string; max_price?: string;
}
