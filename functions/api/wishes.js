import {
  MAX_BODY_BYTES,
  MAX_WISHES,
  makeWish,
  normalizeWish,
  sanitizeWishes,
} from "../../lib/wishes.mjs";
import { hashIp, verifyTurnstile } from "../../lib/security.mjs";

const encoder = new TextEncoder();
const WISH_PREFIX = "wish:";
const RATE_PREFIX = "rate:";
const DEFAULT_RATE_LIMIT = 20;
const DEFAULT_RATE_WINDOW_MINUTES = 10;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

function turnstileState(env) {
  const site = Boolean(env.TURNSTILE_SITE_KEY);
  const secret = Boolean(env.TURNSTILE_SECRET);
  return { enabled: site && secret, misconfigured: site !== secret };
}

function rateSettings(env) {
  const configuredLimit = Number.parseInt(env.WISH_RATE_LIMIT, 10);
  const configuredWindow = Number.parseInt(env.WISH_RATE_WINDOW_MINUTES, 10);

  return {
    limit:
      Number.isFinite(configuredLimit) && configuredLimit > 0
        ? Math.min(configuredLimit, 100)
        : DEFAULT_RATE_LIMIT,
    windowMs:
      (Number.isFinite(configuredWindow) && configuredWindow > 0
        ? Math.min(configuredWindow, 1440)
        : DEFAULT_RATE_WINDOW_MINUTES) * 60 * 1000,
  };
}

/**
 * Best-effort per-IP throttle. KV is eventually consistent, so this is a
 * backstop rather than a precise quota; Turnstile is the primary bot defence.
 * Only a short-lived hash of the IP is stored.
 */
async function enforceRateLimit(env, ip) {
  if (!ip) return { ok: true };

  const { limit, windowMs } = rateSettings(env);
  const now = Date.now();
  const bucket = Math.floor(now / windowMs);
  const key = `${RATE_PREFIX}${await hashIp(ip)}:${bucket}`;

  let count = 0;
  try {
    const raw = await env.WISHES.get(key);
    count = Number.parseInt(raw || "0", 10) || 0;
  } catch (error) {
    console.error("Could not read rate limit:", error);
    return { ok: true };
  }

  if (count >= limit) {
    return {
      ok: false,
      retryAfter: Math.ceil((windowMs - (now % windowMs)) / 1000),
    };
  }

  try {
    await env.WISHES.put(key, String(count + 1), {
      expirationTtl: Math.ceil(windowMs / 1000) + 60,
    });
  } catch (error) {
    console.error("Could not write rate limit:", error);
  }

  return { ok: true };
}

/**
 * Each wish is its own KV entry, so two simultaneous submissions can never
 * overwrite one another. GET lists the entries and sorts newest first.
 */
async function readWishes(env) {
  if (!env.WISHES) {
    throw new Error("Missing KV binding: WISHES");
  }

  const wishes = [];
  let cursor;

  do {
    const page = await env.WISHES.list({
      prefix: WISH_PREFIX,
      cursor: cursor || undefined,
      limit: 1000,
    });

    const values = await Promise.all(page.keys.map((key) => env.WISHES.get(key.name)));
    for (const raw of values) {
      if (!raw) continue;
      try {
        const clean = sanitizeWishes([JSON.parse(raw)]);
        if (clean[0]) wishes.push(clean[0]);
      } catch {
        /* Skip a malformed entry rather than breaking the whole wall. */
      }
    }

    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);

  return wishes
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, MAX_WISHES);
}

export async function onRequestGet({ env }) {
  try {
    return json({ wishes: await readWishes(env) });
  } catch (error) {
    console.error("Could not read wishes:", error);
    return json({ error: "The wish table is unavailable right now." }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const type = request.headers.get("content-type") || "";
    if (!type.includes("application/json")) {
      return json({ error: "Unsupported request." }, 415);
    }

    const text = await request.text();
    if (encoder.encode(text).length > MAX_BODY_BYTES) {
      return json({ error: "That wish is too long." }, 413);
    }

    let input;
    try {
      input = JSON.parse(text);
    } catch {
      return json({ error: "That wish could not be read." }, 400);
    }

    // Honeypot. Real visitors never see or fill this field.
    if (typeof input.website === "string" && input.website.trim()) {
      return json({ ok: true, wish: null }, 201);
    }

    if (!env.WISHES) {
      throw new Error("Missing KV binding: WISHES");
    }

    const turnstile = turnstileState(env);
    if (turnstile.misconfigured) {
      console.error("Turnstile is misconfigured: set both TURNSTILE_SITE_KEY and TURNSTILE_SECRET.");
      return json({ error: "Wish verification is not configured correctly." }, 503);
    }

    const ip = request.headers.get("CF-Connecting-IP") || "";

    if (turnstile.enabled) {
      const verification = await verifyTurnstile(
        input.turnstileToken,
        ip,
        env.TURNSTILE_SECRET
      );
      if (!verification.ok) {
        return json({ error: verification.error }, verification.status || 400);
      }
    }

    const rate = await enforceRateLimit(env, ip);
    if (!rate.ok) {
      const response = json(
        { error: "Too many wishes from this connection. Please try again later." },
        429
      );
      response.headers.set("retry-after", String(rate.retryAfter || 60));
      return response;
    }

    const result = normalizeWish(input);
    if (result.error) {
      return json({ error: result.error }, 400);
    }

    const wish = makeWish(result.wish);
    await env.WISHES.put(`${WISH_PREFIX}${wish.id}`, JSON.stringify(wish));
    return json({ wish }, 201);
  } catch (error) {
    console.error("Could not save wish:", error);
    return json({ error: "Your wish could not be saved. Please try again." }, 500);
  }
}
