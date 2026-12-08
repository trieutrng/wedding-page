import {
  MAX_BODY_BYTES,
  MAX_WISHES,
  makeWish,
  normalizeWish,
  sanitizeWishes,
} from "../../lib/wishes.mjs";

const encoder = new TextEncoder();
const WISH_PREFIX = "wish:";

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

    const result = normalizeWish(input);
    if (result.error) {
      return json({ error: result.error }, 400);
    }

    if (!env.WISHES) {
      throw new Error("Missing KV binding: WISHES");
    }

    const wish = makeWish(result.wish);
    await env.WISHES.put(`${WISH_PREFIX}${wish.id}`, JSON.stringify(wish));
    return json({ wish }, 201);
  } catch (error) {
    console.error("Could not save wish:", error);
    return json({ error: "Your wish could not be saved. Please try again." }, 500);
  }
}
