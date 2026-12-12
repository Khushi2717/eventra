import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { validateEventForm } from "./Admin";
import { ADMIN, hoursFromNow, makeEvent, mockApi, renderApp, USER, withMe } from "../test/helpers";

const stats = {
  total_events: 2, total_users: 14, confirmed_bookings: 6, cancelled_bookings: 1, tickets_sold: 11, revenue: "13200.00",
  events: [{ id: 1, code: "JAZZ-1", name: "Blue Hour Jazz", seats_available: 40, tickets_sold: 10, revenue: "12000.00" },
           { id: 2, code: "OLD-1", name: "Old Gig", seats_available: 5, tickets_sold: 1, revenue: "1200.00" }],
};
const jazz = makeEvent({ id: 1, name: "Blue Hour Jazz", seats_available: 40 });
const old = makeEvent({ id: 2, code: "OLD-1", name: "Old Gig", has_started: true, starts_at: hoursFromNow(-5), seats_available: 5 });
const base = () => ({ ...withMe(ADMIN), "GET /admin/stats": () => ({ json: stats }), "GET /events/search": () => ({ json: [jazz, old] }) });

describe("admin access control", () => {
  it("shows regular users an 'Admins only' message and never calls admin endpoints", async () => {
    const calls = mockApi({ ...withMe(USER) });
    renderApp("/admin", USER);
    expect(await screen.findByText("Admins only")).toBeInTheDocument();
    expect(calls.some((c) => c.path.startsWith("/admin"))).toBe(false);
  });
  it("hides the Admin link from regular users but shows it to admins", async () => {
    mockApi({ ...withMe(USER) });
    const { unmount } = renderApp("/", USER);
    await screen.findByText("Priya Sharma");
    expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
    unmount();
    mockApi({ ...withMe(ADMIN) });
    renderApp("/", ADMIN);
    expect(await screen.findByRole("link", { name: "Admin" })).toBeInTheDocument();
  });
});

describe("admin dashboard", () => {
  it("shows overview statistics and every event including started ones", async () => {
    const calls = mockApi(base());
    renderApp("/admin", ADMIN);
    expect(await screen.findByText("Registered users")).toBeInTheDocument();
    expect(screen.getByText("14")).toBeInTheDocument();
    expect(screen.getByText("₹13,200")).toBeInTheDocument();
    expect(await screen.findByText("Old Gig")).toBeInTheDocument();
    expect(screen.getByText("Started")).toBeInTheDocument();
    expect(calls.some((c) => c.path === "/events/search?include_past=true")).toBe(true);
  });

  it("validates the create form before calling the API", async () => {
    const calls = mockApi(base());
    renderApp("/admin", ADMIN);
    await userEvent.click(await screen.findByRole("button", { name: "New event" }));
    await userEvent.click(screen.getByRole("button", { name: "Create event" }));
    expect(await screen.findByText("Enter an event name.")).toBeInTheDocument();
    expect(screen.getByText("Choose a start date and time.")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it("creates an event with the entered values", async () => {
    const calls = mockApi({ ...base(), "POST /events": (b) => ({ status: 201, json: makeEvent({ ...b, id: 3 }) }) });
    renderApp("/admin", ADMIN);
    await userEvent.click(await screen.findByRole("button", { name: "New event" }));
    const dialog = screen.getByRole("dialog", { name: "Create event" });
    await userEvent.type(within(dialog).getByLabelText("Event name"), "Night Market");
    await userEvent.type(within(dialog).getByLabelText("Event code"), "NIGHT-1");
    await userEvent.type(within(dialog).getByLabelText("Venue"), "Church Street");
    await userEvent.type(within(dialog).getByLabelText("Starts at"), "2030-05-01T18:30");
    await userEvent.type(within(dialog).getByLabelText("Ticket price (₹)"), "350");
    await userEvent.type(within(dialog).getByLabelText("Seats available"), "120");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create event" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST" && c.path === "/events")).toBe(true));
    const body = calls.find((c) => c.method === "POST")!.body as Record<string, unknown>;
    expect(body).toMatchObject({ code: "NIGHT-1", name: "Night Market", venue: "Church Street", category: "concert", ticket_price: "350", seats_available: 120 });
    expect(String(body.starts_at)).toMatch(/^2030-05-01T.*Z$/); // sent as an absolute UTC instant
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("surfaces a duplicate event code error from the server", async () => {
    mockApi({ ...base(), "PUT /events/1": () => ({ status: 409, json: { error: { message: "An event with this code already exists" } } }) });
    renderApp("/admin", ADMIN);
    await userEvent.click(await screen.findByRole("button", { name: "Edit Blue Hour Jazz" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit event" });
    expect(within(dialog).getByLabelText("Event name")).toHaveValue("Blue Hour Jazz"); // form is pre-filled
    await userEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(await within(dialog).findByText("An event with this code already exists")).toBeInTheDocument();
  });

  it("adds seats", async () => {
    const calls = mockApi({ ...base(), "POST /events/1/add-seats": (b) => ({ json: { ...jazz, seats_available: 40 + b.seats } }) });
    renderApp("/admin", ADMIN);
    await userEvent.click(await screen.findByRole("button", { name: "Add seats to Blue Hour Jazz" }));
    const dialog = await screen.findByRole("dialog", { name: "Add seats" });
    await userEvent.clear(within(dialog).getByLabelText("Seats to add"));
    await userEvent.type(within(dialog).getByLabelText("Seats to add"), "25");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add seats" }));
    await waitFor(() => expect(calls.find((c) => c.path === "/events/1/add-seats")?.body).toEqual({ seats: 25 }));
  });

  it("rejects zero or fractional seat counts client-side", async () => {
    const calls = mockApi(base());
    renderApp("/admin", ADMIN);
    await userEvent.click(await screen.findByRole("button", { name: "Add seats to Blue Hour Jazz" }));
    const dialog = await screen.findByRole("dialog");
    const input = within(dialog).getByLabelText("Seats to add");
    await userEvent.clear(input); await userEvent.type(input, "0");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add seats" }));
    expect(await within(dialog).findByText(/whole number of seats, 1 or more/)).toBeInTheDocument();
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it("deletes only after confirmation", async () => {
    const calls = mockApi({ ...base(), "DELETE /events/2": () => ({ status: 204 }) });
    renderApp("/admin", ADMIN);
    await userEvent.click(await screen.findByRole("button", { name: "Delete Old Gig" }));
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
    await userEvent.click(within(await screen.findByRole("dialog", { name: "Delete this event?" })).getByRole("button", { name: "Delete event" }));
    await waitFor(() => expect(calls.some((c) => c.method === "DELETE" && c.path === "/events/2")).toBe(true));
  });

  it("explains why an event with bookings can't be deleted", async () => {
    mockApi({ ...base(), "DELETE /events/1": () => ({ status: 409, json: { error: { message: "Event has bookings and cannot be deleted" } } }) });
    renderApp("/admin", ADMIN);
    await userEvent.click(await screen.findByRole("button", { name: "Delete Blue Hour Jazz" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Delete event" }));
    expect(await screen.findByText("Event has bookings and cannot be deleted")).toBeInTheDocument();
  });
});

describe("validateEventForm", () => {
  const ok = { code: "A-1", name: "n", venue: "v", category: "concert" as const, starts_at: "2030-01-01T10:00", ticket_price: "0", seats_available: "0", description: "", image_url: "" };
  it("accepts a free event with zero seats", () => expect(validateEventForm(ok)).toEqual({}));
  it("rejects bad codes, negative prices and fractional seats", () => {
    const e = validateEventForm({ ...ok, code: "bad code!", ticket_price: "-1", seats_available: "2.5" });
    expect(Object.keys(e).sort()).toEqual(["code", "seats_available", "ticket_price"]);
  });
});
