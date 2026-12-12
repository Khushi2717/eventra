import { describe, expect, it, vi } from "vitest";
import { api, ApiError, getToken, setToken } from "./api";
import { formatPrice, seatsLabel } from "./format";
import { validateEmail, validateName, validatePassword } from "./validation";

describe("validation", () => {
  it("accepts a normal email and rejects malformed ones", () => {
    expect(validateEmail("a@b.co")).toBeUndefined();
    for (const bad of ["", "nope", "a@b", "a b@c.com"]) expect(validateEmail(bad)).toBeDefined();
  });
  it("requires 8+ chars with a letter and a digit", () => {
    expect(validatePassword("short1")).toMatch(/8 characters/);
    expect(validatePassword("alllettersss")).toMatch(/letter and one number/);
    expect(validatePassword("12345678")).toMatch(/letter and one number/);
    expect(validatePassword("Passw0rd!x")).toBeUndefined();
  });
  it("requires a name", () => { expect(validateName("  ")).toBeDefined(); expect(validateName("Asha")).toBeUndefined(); });
});

describe("format", () => {
  it("formats rupees without decimals for whole amounts", () => { expect(formatPrice("1200.00")).toContain("1,200"); expect(formatPrice("1200.00")).not.toContain("."); });
  it("keeps paise when present", () => expect(formatPrice("1500.50")).toContain("1,500.50"));
  it("describes seat availability", () => {
    expect(seatsLabel(0)).toBe("Sold out");
    expect(seatsLabel(3)).toBe("Only 3 left");
    expect(seatsLabel(80)).toBe("80 seats left");
  });
});

describe("api client", () => {
  const respond = (status: number, json: unknown) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(json), { status })));
  it("sends the bearer token", async () => {
    setToken("abc"); respond(200, { ok: 1 }); await api("/x");
    expect((fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1].headers.Authorization).toBe("Bearer abc");
    setToken(null);
  });
  it("uses the server's error message", async () => {
    respond(409, { error: { code: "conflict", message: "Sold out" } });
    await expect(api("/x")).rejects.toMatchObject({ status: 409, message: "Sold out" });
  });
  it("reports unreachable servers clearly", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fail"); }));
    await expect(api("/x")).rejects.toBeInstanceOf(ApiError);
    await expect(api("/x")).rejects.toThrow(/Can't reach the server/);
  });
  it("clears the token on 401", async () => {
    setToken("stale"); respond(401, { error: { message: "expired" } });
    await expect(api("/x")).rejects.toMatchObject({ status: 401 });
    expect(getToken()).toBeNull();
  });
});
