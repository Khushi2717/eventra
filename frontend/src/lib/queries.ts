import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { AdminStats, Booking, EventFilters, EventInput, EventItem } from "./types";

const toQuery = (params: Record<string, string | boolean | undefined>): string => {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== "") sp.set(k, String(v)); });
  const s = sp.toString();
  return s ? `?${s}` : "";
};

export const useEvents = (filters: EventFilters = {}, enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["events", filters],
    queryFn: () => {
      const hasFilter = Object.values(filters).some(Boolean);
      return api<EventItem[]>(hasFilter ? `/events/search${toQuery({ ...filters })}` : "/events");
    },
  });

export const useEvent = (id: number) => useQuery({ queryKey: ["event", id], queryFn: () => api<EventItem>(`/events/${id}`) });
export const useMyBookings = () => useQuery({ queryKey: ["bookings"], queryFn: () => api<Booking[]>("/bookings/me") });
export const useAdminEvents = () =>
  useQuery({ queryKey: ["admin", "events"], queryFn: () => api<EventItem[]>("/events/search?include_past=true") });
export const useAdminStats = () => useQuery({ queryKey: ["admin", "stats"], queryFn: () => api<AdminStats>("/admin/stats") });

/** Any write can change seats, bookings or stats, so refresh all of them. */
function useRefreshingMutation<TVars, TData>(fn: (vars: TVars) => Promise<TData>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all([
      qc.invalidateQueries({ queryKey: ["events"] }), qc.invalidateQueries({ queryKey: ["event"] }),
      qc.invalidateQueries({ queryKey: ["bookings"] }), qc.invalidateQueries({ queryKey: ["admin"] }),
    ]),
  });
}

export const useBook = (eventId: number) =>
  useRefreshingMutation((tickets: number) => api<Booking>(`/events/${eventId}/book`, { method: "POST", body: { tickets } }));
export const useCancelBooking = () =>
  useRefreshingMutation((id: number) => api<Booking>(`/bookings/${id}/cancel`, { method: "POST" }));
export const useCreateEvent = () =>
  useRefreshingMutation((data: EventInput) => api<EventItem>("/events", { method: "POST", body: data }));
export const useUpdateEvent = () =>
  useRefreshingMutation(({ id, data }: { id: number; data: EventInput }) => api<EventItem>(`/events/${id}`, { method: "PUT", body: data }));
export const useDeleteEvent = () =>
  useRefreshingMutation((id: number) => api<void>(`/events/${id}`, { method: "DELETE" }));
export const useAddSeats = () =>
  useRefreshingMutation(({ id, seats }: { id: number; seats: number }) => api<EventItem>(`/events/${id}/add-seats`, { method: "POST", body: { seats } }));
