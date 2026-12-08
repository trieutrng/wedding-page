/**
 * Shared wish rules used by the Cloudflare function and the local dev server.
 * Keeping validation in one place prevents the two backends from drifting.
 */

export const MAX_NAME = 60;
export const MAX_MESSAGE = 500;
export const MAX_WISHES = 500;
export const MAX_BODY_BYTES = 16 * 1024;

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function cleanName(value) {
  return String(value ?? "")
    .replace(CONTROL_CHARS, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_NAME)
    .trim();
}

export function cleanMessage(value) {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_MESSAGE)
    .trim();
}

export function normalizeWish(input) {
  if (!input || typeof input !== "object") {
    return { error: "That wish could not be read." };
  }

  const name = cleanName(input.name);
  if (!name) {
    return { error: "Please add your name." };
  }

  if (input.side !== "bride" && input.side !== "groom") {
    return { error: "Please choose whether you are a friend of the bride or the groom." };
  }

  const message = cleanMessage(input.message);
  if (!message) {
    return { error: "Please write a wish." };
  }

  return { wish: { name, side: input.side, message } };
}

export function makeWish({ name, side, message }) {
  return {
    id: crypto.randomUUID(),
    name,
    side,
    message,
    createdAt: new Date().toISOString(),
  };
}

/** Defensive cleanup for wishes read back out of storage. */
export function sanitizeWishes(value) {
  if (!Array.isArray(value)) return [];

  return value
    .filter(
      (wish) =>
        wish &&
        typeof wish === "object" &&
        typeof wish.id === "string" &&
        typeof wish.name === "string" &&
        (wish.side === "bride" || wish.side === "groom") &&
        typeof wish.message === "string"
    )
    .slice(0, MAX_WISHES)
    .map((wish) => ({
      id: wish.id.slice(0, 100),
      name: cleanName(wish.name),
      side: wish.side,
      message: cleanMessage(wish.message),
      createdAt: typeof wish.createdAt === "string" ? wish.createdAt : "",
    }))
    .filter((wish) => wish.name && wish.message);
}
