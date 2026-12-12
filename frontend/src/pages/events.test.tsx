import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { hoursFromNow, makeBooking, makeEvent, mockApi, renderApp, USER, withMe } from "../test/helpers";

const jazz = makeEvent({ id: 1, name: "Blue Hour Jazz", ticket_price: "1200.00", seats_available: 5 });
const derby = makeEvent({ id: 2, name: "Southern Derby", category: "sports", ticket_price: "750.00", seats_available: 900, code: "DERBY" });
const soldOut = makeEvent({ id: 3, name: "Stand-Up Saturday", seats_available: 0, is_sold_out: true, code: "LOL" });

describe("event discovery", () => {
  it("lists events with price and availability indicators", async () => {
    mockApi({ ...withMe(USER), "GET /events": () => ({ json: [jazz, derby, soldOut] }) });
    renderApp("/events", USER);
    expect(await screen.findByText("Blue Hour Jazz")).toBeInTheDocument();
    expect(screen.getByText("Only 5 left")).toBeInTheDocument();
    expect(screen.getByText("900 seats left")).toBeInTheDocument();
    expect(screen.getByText("Sold out")).toBeInTheDocument();
    expect(screen.getByText("3 events")).toBeInTheDocument();
  });

  it("shows a started indicator on events that have begun", async () => {
    mockApi({ ...withMe(USER), "GET /events": () => ({ json: [makeEvent({ has_started: true, starts_at: hoursFromNow(-1) })] }) });
    renderApp("/events", USER);
    expect(await screen.findByText("Event started")).toBeInTheDocument();
  });

  it("shows loading skeletons before data arrives", async () => {
    mockApi({ ...withMe(USER), "GET /events": () => ({ json: [] }) });
    renderApp("/events", USER);
    expect(await screen.findByLabelText("Loading events")).toBeInTheDocument();
  });

  it("searches by text after a short pause, using the search endpoint", async () => {
    const calls = mockApi({ ...withMe(USER), "GET /events": () => ({ json: [jazz, derby] }), "GET /events/search": () => ({ json: [jazz] }) });
    renderApp("/events", USER);
    await screen.findByText("Southern Derby");
    await userEvent.type(screen.getByLabelText("Search by event or venue"), "jazz");
    await waitFor(() => expect(screen.queryByText("Southern Derby")).not.toBeInTheDocument(), { timeout: 3000 });
    expect(calls.some((c) => c.path === "/events/search?q=jazz")).toBe(true);
  });

  it("filters by category via the chips", async () => {
    const calls = mockApi({ ...withMe(USER), "GET /events": () => ({ json: [jazz, derby] }), "GET /events/search": () => ({ json: [derby] }) });
    renderApp("/events", USER);
    await screen.findByText("Blue Hour Jazz");
    await userEvent.click(screen.getByRole("button", { name: /^sports$/i }));
    expect(await screen.findByText("1 event")).toBeInTheDocument();
    expect(calls.some((c) => c.path.includes("category=sports"))).toBe(true);
    expect(screen.getByRole("button", { name: /^sports$/i })).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps a clicked category even when the search box's delayed update fires afterwards", async () => {
    mockApi({ ...withMe(USER), "GET /events": () => ({ json: [jazz, derby] }), "GET /events/search": () => ({ json: [derby] }) });
    renderApp("/events", USER);
    await screen.findByText("Blue Hour Jazz");
    await userEvent.click(screen.getByRole("button", { name: /^sports$/i }));
    await new Promise((r) => setTimeout(r, 600)); // let the 300 ms search debounce fire
    expect(screen.getByRole("button", { name: /^sports$/i })).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByText("1 event")).toBeInTheDocument();
  });

  it("sends price and date-range filters to the API", async () => {
    const calls = mockApi({ ...withMe(USER), "GET /events": () => ({ json: [jazz] }), "GET /events/search": () => ({ json: [jazz] }) });
    renderApp("/events?min_price=500&max_price=1500&date_from=2030-01-01", USER);
    await screen.findByText("Blue Hour Jazz");
    const search = calls.find((c) => c.path.startsWith("/events/search"))!;
    expect(search.path).toContain("min_price=500");
    expect(search.path).toContain("max_price=1500");
    // 1 Jan at the viewer's local midnight, as an absolute UTC instant (differs by timezone, so compute it here).
    const expected = encodeURIComponent(new Date("2030-01-01T00:00:00").toISOString());
    expect(search.path).toContain(`date_from=${expected}`);
  });

  it("blocks an impossible price range with a message instead of calling the API", async () => {
    const calls = mockApi({ ...withMe(USER), "GET /events": () => ({ json: [jazz] }), "GET /events/search": () => ({ json: [] }) });
    renderApp("/events?min_price=900&max_price=100", USER);
    expect(await screen.findByText(/Minimum price can't be higher/)).toBeInTheDocument();
    expect(calls.some((c) => c.path.startsWith("/events/search"))).toBe(false);
  });

  it("sorts by price", async () => {
    mockApi({ ...withMe(USER), "GET /events": () => ({ json: [jazz, derby] }) });
    renderApp("/events", USER);
    await screen.findByText("Blue Hour Jazz");
    await userEvent.selectOptions(screen.getByLabelText("Sort by"), "price-asc");
    const names = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(names).toEqual(["Southern Derby", "Blue Hour Jazz"]);
  });

  it("shows helpful guidance and a clear button when nothing matches", async () => {
    mockApi({ ...withMe(USER), "GET /events": () => ({ json: [jazz] }), "GET /events/search": () => ({ json: [] }) });
    renderApp("/events?q=zzz", USER);
    expect(await screen.findByText("No events match those filters")).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: /Clear (all )?filters/ })[0]);
    expect(await screen.findByText("Blue Hour Jazz")).toBeInTheDocument();
  });

  it("shows an error state with retry when the server fails", async () => {
    let fail = true;
    mockApi({ ...withMe(USER), "GET /events": () => (fail ? { status: 500, json: { error: { message: "Database is down" } } } : { json: [jazz] }) });
    renderApp("/events", USER);
    expect(await screen.findByText("Database is down")).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Blue Hour Jazz")).toBeInTheDocument();
  });
});

describe("event detail and booking", () => {
  const detailRoutes = (event = jazz, extra = {}) => ({ ...withMe(USER), "GET /events/1": () => ({ json: event }), ...extra });

  it("shows details and updates the total as tickets change", async () => {
    mockApi(detailRoutes(makeEvent({ ...jazz, seats_available: 50 })));
    renderApp("/events/1", USER);
    expect(await screen.findByRole("heading", { name: "Blue Hour Jazz", level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/Event code JAZZ-1/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "More tickets" }));
    await userEvent.click(screen.getByRole("button", { name: "More tickets" }));
    expect(screen.getByLabelText("Ticket quantity")).toHaveTextContent("3");
    expect(screen.getByText("₹3,600")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Book 3 tickets" })).toBeEnabled();
  });

  it("cannot select more tickets than seats remaining", async () => {
    mockApi(detailRoutes(makeEvent({ seats_available: 2 })));
    renderApp("/events/1", USER);
    const more = await screen.findByRole("button", { name: "More tickets" });
    await userEvent.click(more);
    expect(more).toBeDisabled();
    expect(screen.getByRole("button", { name: "Fewer tickets" })).toBeEnabled();
  });

  it("disables booking for sold-out events", async () => {
    mockApi(detailRoutes(soldOut, { "GET /events/1": () => ({ json: soldOut }) }));
    renderApp("/events/1", USER);
    expect(await screen.findByRole("button", { name: "Sold out" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "More tickets" })).not.toBeInTheDocument();
  });

  it("disables booking for events that already started", async () => {
    mockApi(detailRoutes(makeEvent({ has_started: true })));
    renderApp("/events/1", USER);
    expect(await screen.findByRole("button", { name: "Event started" })).toBeDisabled();
    expect(screen.getByText(/can no longer be booked/)).toBeInTheDocument();
  });

  it("confirms, books, and shows the booking reference", async () => {
    let seats = 5;
    const calls = mockApi(detailRoutes(jazz, {
      "GET /events/1": () => ({ json: { ...jazz, seats_available: seats } }),
      "POST /events/1/book": (b: { tickets: number }) => { seats -= b.tickets; return { status: 201, json: makeBooking({ tickets: b.tickets }) }; },
    }));
    renderApp("/events/1", USER);
    await userEvent.click(await screen.findByRole("button", { name: "More tickets" }));
    await userEvent.click(screen.getByRole("button", { name: "Book 2 tickets" }));
    const dialog = await screen.findByRole("dialog", { name: "Confirm your booking" });
    expect(dialog).toHaveTextContent("₹2,400");
    expect(calls.some((c) => c.path === "/events/1/book")).toBe(false); // nothing booked until confirmed
    await userEvent.click(screen.getByRole("button", { name: /Confirm booking/ }));
    expect(await screen.findByText(/Booking confirmed/)).toHaveTextContent("EVT-AB12CD34");
    expect(calls.find((c) => c.path === "/events/1/book")?.body).toEqual({ tickets: 2 });
    expect(await screen.findByText("Only 3 left")).toBeInTheDocument(); // availability refreshed
  });

  it("shows the server's reason inside the dialog if booking fails", async () => {
    mockApi(detailRoutes(jazz, { "POST /events/1/book": () => ({ status: 409, json: { error: { message: "Only 1 seats left; you requested 2" } } }) }));
    renderApp("/events/1", USER);
    await userEvent.click(await screen.findByRole("button", { name: "More tickets" }));
    await userEvent.click(screen.getByRole("button", { name: "Book 2 tickets" }));
    await userEvent.click(await screen.findByRole("button", { name: /Confirm booking/ }));
    expect(await screen.findByText("Only 1 seats left; you requested 2")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("closes the dialog with Escape without booking", async () => {
    const calls = mockApi(detailRoutes());
    renderApp("/events/1", USER);
    await userEvent.click(await screen.findByRole("button", { name: "Book 1 ticket" }));
    await screen.findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it("shows a not-found state for a missing event", async () => {
    mockApi({ ...withMe(USER), "GET /events/1": () => ({ status: 404, json: { error: { message: "Event not found" } } }) });
    renderApp("/events/1", USER);
    expect(await screen.findByText("Event not found")).toBeInTheDocument();
  });
});

describe("my bookings and cancellation", () => {
  const upcoming = makeBooking({ id: 7 });
  const started = makeBooking({ id: 8, reference: "EVT-STARTED1", event: makeEvent({ id: 9, name: "Old Gig", starts_at: hoursFromNow(-3), has_started: true }) });
  const cancelled = makeBooking({ id: 9, reference: "EVT-GONE0001", status: "cancelled", cancelled_at: new Date().toISOString() });

  it("lists bookings and offers Cancel only where permitted", async () => {
    mockApi({ ...withMe(USER), "GET /bookings/me": () => ({ json: [upcoming, started, cancelled] }) });
    renderApp("/bookings", USER);
    expect(await screen.findByText("Ref EVT-AB12CD34")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Cancel booking" })).toHaveLength(1);
    expect(screen.getByText("Cancelled", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText(/Event started; can't be cancelled/)).toBeInTheDocument();
    expect(screen.getAllByText(/₹2,400/).length).toBeGreaterThan(0);
  });

  it("shows an empty state with a way forward", async () => {
    mockApi({ ...withMe(USER), "GET /bookings/me": () => ({ json: [] }) });
    renderApp("/bookings", USER);
    expect(await screen.findByText("No bookings yet")).toBeInTheDocument();
    expect(within(screen.getByRole("main")).getByRole("link", { name: "Browse events" })).toHaveAttribute("href", "/events");
  });

  it("asks for confirmation, then cancels", async () => {
    let status: "confirmed" | "cancelled" = "confirmed";
    const calls = mockApi({
      ...withMe(USER),
      "GET /bookings/me": () => ({ json: [{ ...upcoming, status }] }),
      "POST /bookings/7/cancel": () => { status = "cancelled"; return { json: { ...upcoming, status } }; },
    });
    renderApp("/bookings", USER);
    await userEvent.click(await screen.findByRole("button", { name: "Cancel booking" }));
    const dialog = await screen.findByRole("dialog", { name: "Cancel this booking?" });
    expect(calls.some((c) => c.path.endsWith("/cancel"))).toBe(false);
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel booking" }));
    expect(await screen.findByText(/Seats returned to sale/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel booking" })).not.toBeInTheDocument();
  });

  it("keeps the booking if the user backs out", async () => {
    const calls = mockApi({ ...withMe(USER), "GET /bookings/me": () => ({ json: [upcoming] }) });
    renderApp("/bookings", USER);
    await userEvent.click(await screen.findByRole("button", { name: "Cancel booking" }));
    await userEvent.click(await screen.findByRole("button", { name: "Keep it" }));
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it("explains why cancellation failed", async () => {
    mockApi({ ...withMe(USER), "GET /bookings/me": () => ({ json: [upcoming] }),
      "POST /bookings/7/cancel": () => ({ status: 409, json: { error: { message: "This event has already started; the booking can no longer be cancelled" } } }) });
    renderApp("/bookings", USER);
    await userEvent.click(await screen.findByRole("button", { name: "Cancel booking" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancel booking" }));
    expect(await screen.findByText(/already started; the booking can no longer be cancelled/)).toBeInTheDocument();
  });
});
