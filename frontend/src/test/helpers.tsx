import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import App from "../App";
import { ToastProvider } from "../components/Toast";
import { AuthProvider } from "../context/AuthContext";
import type { Booking, EventItem, User } from "../lib/types";

export const hoursFromNow = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

export const makeEvent = (o: Partial<EventItem> = {}): EventItem => ({
  id: 1, code: "JAZZ-1", name: "Blue Hour Jazz", venue: "Jazz Lounge", category: "concert", starts_at: hoursFromNow(48),
  ticket_price: "1200.00", seats_available: 50, description: "An intimate evening.", image_url: null,
  is_sold_out: false, has_started: false, ...o,
});

export const makeBooking = (o: Partial<Booking> = {}): Booking => ({
  id: 7, reference: "EVT-AB12CD34", tickets: 2, unit_price: "1200.00", total_price: "2400.00", status: "confirmed",
  booked_at: new Date().toISOString(), cancelled_at: null, event: makeEvent(), ...o,
});

export const USER: User = { id: 1, name: "Priya Sharma", email: "priya@eventra.dev", role: "user" };
export const ADMIN: User = { id: 2, name: "Ada Admin", email: "admin@eventra.dev", role: "admin" };

type Handler = (body: any, url: URL) => { status?: number; json?: unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
export interface Call { method: string; path: string; body: unknown }

/** Replaces fetch with an in-test fake server. Routes are "METHOD /path" -> handler. Unmatched routes fail loudly. */
export function mockApi(routes: Record<string, Handler>) {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input, "http://localhost");
    const method = init.method ?? "GET";
    const path = url.pathname.replace(/^\/api/, "");
    const body = init.body ? JSON.parse(init.body as string) : undefined;
    calls.push({ method, path: path + url.search, body });
    const handler = routes[`${method} ${path}`];
    if (!handler) return new Response(JSON.stringify({ error: { message: `unmocked ${method} ${path}` } }), { status: 500 });
    const { status = 200, json = null } = handler(body, url);
    return new Response(status === 204 ? null : JSON.stringify(json), { status });
  }));
  return calls;
}

export function renderApp(path: string, user?: User) {
  localStorage.clear();
  if (user) localStorage.setItem("eventra.token", "test-token");
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <ToastProvider><AuthProvider><App /></AuthProvider></ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

export const withMe = (user: User): Record<string, Handler> => ({ "GET /auth/me": () => ({ json: user }) });
