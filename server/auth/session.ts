import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";

export const SESSION_COOKIE = "mt_session";
const SESSION_DAYS = 14;

export function sessionSecret() {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set to at least 32 characters (run `npm run hash-password`).");
  }
  return secret;
}

function secureCookies() {
  return process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
}

const cookieOptions = () => ({
  path: "/",
  httpOnly: true,
  sameSite: "Lax" as const,
  secure: secureCookies(),
});

/** The cookie value is the expiry time; the HMAC signature proves we issued it. */
export async function startSession(c: Context) {
  const expires = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  await setSignedCookie(c, SESSION_COOKIE, String(expires), sessionSecret(), {
    ...cookieOptions(),
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export function endSession(c: Context) {
  deleteCookie(c, SESSION_COOKIE, cookieOptions());
}

export async function hasSession(c: Context) {
  const value = await getSignedCookie(c, sessionSecret(), SESSION_COOKIE);
  if (!value) return false;
  const expires = Number(value);
  return Number.isFinite(expires) && expires > Date.now();
}

export const requireSession: MiddlewareHandler = async (c, next) => {
  if (!(await hasSession(c))) return c.json({ error: "Locked" }, 401);
  await next();
};
