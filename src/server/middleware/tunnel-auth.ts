import type { Context, Next } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { getTunnelToken } from "../../core/tunnel.js";

const COOKIE_NAME = "crewdeck_token";
const COOKIE_MAX_AGE = 60 * 60 * 24; // 24 hours

/**
 * Middleware that protects tunnel access with a token.
 * Token can be provided as:
 *   - Query param: ?token=xxx
 *   - Cookie: crewdeck_token=xxx
 *
 * On first valid token, sets a cookie so subsequent requests don't need the param.
 * Only active when a tunnel token exists (i.e., tunnel is enabled).
 * Local requests (localhost) bypass auth.
 */
export async function tunnelAuth(c: Context, next: Next) {
  const token = getTunnelToken();

  // No tunnel token = no auth needed (local mode)
  if (!token) return next();

  // Bypass for localhost requests
  const host = c.req.header("host") || "";
  if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) {
    return next();
  }

  // Check cookie first
  const cookieToken = getCookie(c, COOKIE_NAME);
  if (cookieToken === token) return next();

  // Check query param
  const queryToken = c.req.query("token");
  if (queryToken === token) {
    // Set cookie for future requests
    setCookie(c, COOKIE_NAME, token, {
      maxAge: COOKIE_MAX_AGE,
      httpOnly: true,
      sameSite: "Lax",
      secure: true,
      path: "/",
    });
    return next();
  }

  // Unauthorized
  return c.json({ error: "Invalid or missing access token" }, 401);
}
