import type { NextRequest, NextResponse } from "next/server";

import { DomainError } from "@/server/pb/errors";

export const PB_AUTH_COOKIE = "pb_auth";

const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export const INSECURE_ORIGIN_MESSAGE =
  "This server is being reached over plain HTTP, and the browser will not keep a secure sign-in cookie on it. Serve Stowage over HTTPS, or set AUTH_COOKIE_SECURE=false on the server if it runs on a network you trust.";

let warnedInvalidValue = false;
let warnedOptOut = false;

/**
 * Whether the session cookie gets the `Secure` attribute.
 *
 * Secure by default in production. `AUTH_COOKIE_SECURE=false` is an explicit
 * opt-out for plain-HTTP installs on a trusted network; `true` forces Secure in
 * development too. Read at call time, since the release image bakes in
 * NODE_ENV but this is a runtime setting.
 */
export function shouldUseSecureCookie(): boolean {
  const raw = process.env.AUTH_COOKIE_SECURE?.trim().toLowerCase() ?? "";

  if (raw === "false") {
    if (!warnedOptOut && process.env.NODE_ENV === "production") {
      warnedOptOut = true;
      console.warn(
        "[auth] AUTH_COOKIE_SECURE=false: session cookies are sent without the Secure flag. Only use this for plain HTTP on a network you trust.",
      );
    }
    return false;
  }

  if (raw === "true") return true;

  if (raw !== "") {
    if (!warnedInvalidValue) {
      warnedInvalidValue = true;
      console.warn(
        `[auth] Ignoring AUTH_COOKIE_SECURE=${JSON.stringify(process.env.AUTH_COOKIE_SECURE)}: expected "true" or "false". Session cookies stay Secure.`,
      );
    }
    return true;
  }

  return process.env.NODE_ENV === "production";
}

function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "[::1]" ||
    /^127(\.\d{1,3}){3}$/.test(host)
  );
}

/**
 * Refuse to sign in when the browser is on a plain-HTTP, non-loopback origin
 * while the cookie is Secure: the browser would drop the cookie and the user
 * would appear signed in without a session.
 *
 * Uses the `Origin` header rather than X-Forwarded-Proto, because Next fills
 * in X-Forwarded-Proto itself when a TLS-terminating proxy leaves it out. A
 * missing or unparseable Origin lets the request through. This only decides
 * whether to show an error; it never weakens the cookie.
 */
export function assertSecureCookieCanBeStored(req: NextRequest) {
  if (!shouldUseSecureCookie()) return;

  const origin = req.headers.get("origin");
  if (!origin) return;

  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return;
  }

  if (url.protocol === "http:" && !isLoopbackHost(url.hostname)) {
    throw new DomainError(INSECURE_ORIGIN_MESSAGE, 400);
  }
}

export function setPbAuthCookie(res: NextResponse, token: string) {
  res.cookies.set({
    name: PB_AUTH_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export function clearPbAuthCookie(res: NextResponse) {
  res.cookies.set({
    name: PB_AUTH_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}
