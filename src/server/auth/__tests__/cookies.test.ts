import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

async function loadCookies() {
  // Fresh module per test so the warn-once flags start clean.
  vi.resetModules();
  return import("@/server/auth/cookies");
}

function setCookieHeader(apply: (res: NextResponse) => void): string | null {
  const res = NextResponse.json({});
  apply(res);
  return res.headers.get("set-cookie");
}

function loginRequest(origin?: string) {
  const headers = new Headers();
  if (origin !== undefined) headers.set("origin", origin);
  return new NextRequest("http://app:3000/api/auth/login", {
    method: "POST",
    headers,
  });
}

describe("session cookie Secure flag", () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    warn.mockRestore();
  });

  it.each([
    ["production", undefined, true],
    ["production", "", true],
    ["production", "  ", true],
    ["production", "true", true],
    ["production", "TRUE", true],
    ["production", "false", false],
    ["production", " False ", false],
    ["production", "0", true],
    ["production", "no", true],
    ["development", undefined, false],
    ["development", "true", true],
    ["development", "false", false],
    ["test", undefined, false],
  ] as const)(
    "NODE_ENV=%s AUTH_COOKIE_SECURE=%j -> secure=%s",
    async (nodeEnv, value, expected) => {
      vi.stubEnv("NODE_ENV", nodeEnv);
      if (value !== undefined) vi.stubEnv("AUTH_COOKIE_SECURE", value);
      const { shouldUseSecureCookie } = await loadCookies();
      expect(shouldUseSecureCookie()).toBe(expected);
    },
  );

  it("warns once about an unrecognised value", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_COOKIE_SECURE", "nope");
    const { shouldUseSecureCookie } = await loadCookies();
    shouldUseSecureCookie();
    shouldUseSecureCookie();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toMatch(
      /Ignoring AUTH_COOKIE_SECURE/,
    );
  });

  it("warns once when the opt-out is active in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_COOKIE_SECURE", "false");
    const { shouldUseSecureCookie } = await loadCookies();
    shouldUseSecureCookie();
    shouldUseSecureCookie();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toMatch(/without the Secure flag/);
  });

  it("sets and clears the cookie with Secure by default in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { setPbAuthCookie, clearPbAuthCookie } = await loadCookies();
    expect(setCookieHeader((res) => setPbAuthCookie(res, "tok"))).toMatch(
      /;\s*secure/i,
    );
    expect(setCookieHeader(clearPbAuthCookie)).toMatch(/;\s*secure/i);
  });

  it("sets and clears the cookie without Secure when opted out", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_COOKIE_SECURE", "false");
    const { setPbAuthCookie, clearPbAuthCookie } = await loadCookies();
    const set = setCookieHeader((res) => setPbAuthCookie(res, "tok"));
    expect(set).toMatch(/pb_auth=tok/);
    expect(set).toMatch(/HttpOnly/i);
    expect(set).not.toMatch(/secure/i);
    expect(setCookieHeader(clearPbAuthCookie)).not.toMatch(/secure/i);
  });
});

describe("assertSecureCookieCanBeStored", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    "http://192.168.9.56:8084",
    "http://stowage.lan",
    "http://10.0.0.5",
  ])("rejects a plain-HTTP origin %s while Secure is on", async (origin) => {
    vi.stubEnv("NODE_ENV", "production");
    const { assertSecureCookieCanBeStored, INSECURE_ORIGIN_MESSAGE } =
      await loadCookies();
    expect(() => assertSecureCookieCanBeStored(loginRequest(origin))).toThrow(
      INSECURE_ORIGIN_MESSAGE,
    );
  });

  it.each([
    "https://stowage.example.com",
    "https://192.168.9.56",
    "http://localhost:3000",
    "http://app.localhost:3000",
    "http://127.0.0.1:3000",
    "http://127.1.2.3",
    "http://[::1]:3000",
    "null",
    "not a url",
  ])("allows origin %s", async (origin) => {
    vi.stubEnv("NODE_ENV", "production");
    const { assertSecureCookieCanBeStored } = await loadCookies();
    expect(() =>
      assertSecureCookieCanBeStored(loginRequest(origin)),
    ).not.toThrow();
  });

  it("allows a request without an Origin header", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { assertSecureCookieCanBeStored } = await loadCookies();
    expect(() => assertSecureCookieCanBeStored(loginRequest())).not.toThrow();
  });

  it("allows plain HTTP when the opt-out is set", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_COOKIE_SECURE", "false");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { assertSecureCookieCanBeStored } = await loadCookies();
    expect(() =>
      assertSecureCookieCanBeStored(loginRequest("http://192.168.9.56:8084")),
    ).not.toThrow();
  });

  it("allows plain HTTP in development, where the cookie is not Secure", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const { assertSecureCookieCanBeStored } = await loadCookies();
    expect(() =>
      assertSecureCookieCanBeStored(loginRequest("http://192.168.9.56:3000")),
    ).not.toThrow();
  });
});
