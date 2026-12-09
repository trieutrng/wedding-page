/**
 * Shared security helpers for the Cloudflare Function and the local server.
 */

export const TURNSTILE_VERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * Verify a Turnstile token. Returns { ok: true } or
 * { ok: false, status, error } with a user-safe message.
 */
export async function verifyTurnstile(token, ip, secret) {
  if (!secret) return { ok: true, skipped: true };

  if (typeof token !== "string" || !token.trim()) {
    return {
      ok: false,
      status: 400,
      error: "Please complete the verification and try again.",
    };
  }

  const body = new URLSearchParams();
  body.set("secret", secret);
  body.set("response", token.trim());
  if (ip) body.set("remoteip", ip);

  let response;
  try {
    response = await fetch(TURNSTILE_VERIFY_URL, { method: "POST", body });
  } catch {
    return {
      ok: false,
      status: 502,
      error: "Verification is temporarily unavailable. Please try again.",
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      status: 502,
      error: "Verification is temporarily unavailable. Please try again.",
    };
  }

  let result = null;
  try {
    result = await response.json();
  } catch {
    /* fall through to the generic failure */
  }

  if (!result || result.success !== true) {
    if (result && Array.isArray(result["error-codes"])) {
      console.warn("Turnstile rejected a token:", result["error-codes"]);
    }
    return {
      ok: false,
      status: 400,
      error: "Verification failed. Please try again.",
    };
  }

  return { ok: true };
}

/**
 * Avoid storing raw visitor IPs in KV. The hash is only used as a
 * short-lived rate-limit bucket key.
 */
export async function hashIp(ip) {
  const bytes = new TextEncoder().encode(String(ip));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .slice(0, 16)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
