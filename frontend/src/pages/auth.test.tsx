import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { mockApi, renderApp, USER, withMe } from "../test/helpers";

describe("registration", () => {
  it("shows validation errors and does not call the API", async () => {
    const calls = mockApi({});
    renderApp("/register");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Enter your name.")).toBeInTheDocument();
    expect(screen.getByText(/valid email address/)).toBeInTheDocument();
    expect(screen.getByText(/at least 8 characters/i, { selector: "p[role=alert]" })).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it("registers, logs in, and lands on the events page", async () => {
    const calls = mockApi({
      "POST /auth/register": () => ({ status: 201, json: USER }),
      "POST /auth/login": () => ({ json: { access_token: "tok", token_type: "bearer", user: USER } }),
      "GET /events": () => ({ json: [] }),
    });
    renderApp("/register");
    await userEvent.type(screen.getByLabelText("Full name"), "Priya Sharma");
    await userEvent.type(screen.getByLabelText("Email"), "priya@eventra.dev");
    await userEvent.type(screen.getByLabelText("Password"), "Passw0rd!x");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("heading", { name: "Events" })).toBeInTheDocument();
    expect(calls.find((c) => c.path === "/auth/register")?.body).toEqual({ name: "Priya Sharma", email: "priya@eventra.dev", password: "Passw0rd!x" });
    expect(localStorage.getItem("eventra.token")).toBe("tok");
  });

  it("shows the server's message when the email is taken", async () => {
    mockApi({ "POST /auth/register": () => ({ status: 409, json: { error: { message: "An account with this email already exists" } } }) });
    renderApp("/register");
    await userEvent.type(screen.getByLabelText("Full name"), "A");
    await userEvent.type(screen.getByLabelText("Email"), "a@b.com");
    await userEvent.type(screen.getByLabelText("Password"), "Passw0rd!x");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("An account with this email already exists")).toBeInTheDocument();
  });

  it("toggles password visibility", async () => {
    mockApi({});
    renderApp("/register");
    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(input).toHaveAttribute("type", "text");
  });
});

describe("login and route protection", () => {
  it("rejects wrong credentials with a clear message", async () => {
    mockApi({ "POST /auth/login": () => ({ status: 401, json: { error: { message: "Invalid email or password" } } }) });
    renderApp("/login");
    await userEvent.type(screen.getByLabelText("Email"), "a@b.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrongpass1");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Invalid email or password")).toBeInTheDocument();
    expect(localStorage.getItem("eventra.token")).toBeNull();
  });

  it("sends anonymous visitors from a protected page to login", async () => {
    mockApi({});
    renderApp("/bookings");
    expect((await screen.findAllByRole("heading", { name: "Welcome back" })).length).toBeGreaterThan(0);
  });

  it("returns the user to the page they wanted after login", async () => {
    mockApi({
      "POST /auth/login": () => ({ json: { access_token: "t", token_type: "bearer", user: USER } }),
      "GET /bookings/me": () => ({ json: [] }),
    });
    renderApp("/login?next=%2Fbookings");
    await userEvent.type(screen.getByLabelText("Email"), "priya@eventra.dev");
    await userEvent.type(screen.getByLabelText("Password"), "Passw0rd!x");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("heading", { name: "My bookings" })).toBeInTheDocument();
  });

  it("ignores an off-site next= parameter", async () => {
    mockApi({ ...withMe(USER), "GET /events": () => ({ json: [] }) });
    renderApp("/login?next=//evil.example", USER);
    expect(await screen.findByRole("heading", { name: "Events" })).toBeInTheDocument();
  });

  it("restores a session from a stored token and can sign out", async () => {
    mockApi({ ...withMe(USER) });
    renderApp("/", USER);
    expect(await screen.findByText("Priya Sharma")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(localStorage.getItem("eventra.token")).toBeNull());
    expect(await within(screen.getByRole("navigation", { name: "Main" })).findByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });

  it("does not request event listings on the public landing page", async () => {
    const calls = mockApi({});
    renderApp("/");
    expect(await screen.findByText(/See what's on near you/)).toBeInTheDocument();
    expect(calls.filter((c) => c.path.startsWith("/events"))).toHaveLength(0);
  });
});
