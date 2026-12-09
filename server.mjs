/**
 * Local development server for the wedding site.
 *
 * Serves the static site and implements the same /api/wishes contract as the
 * Cloudflare Pages Function, storing wishes in .local/wishes.json.
 *
 *   node server.mjs
 *   PORT=8090 node server.mjs
 *
 * This file is only for local development. Production uses functions/api/wishes.js
 * with a Cloudflare KV binding.
 */

import { createReadStream } from "node:fs";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  MAX_BODY_BYTES,
  MAX_WISHES,
  makeWish,
  normalizeWish,
  sanitizeWishes,
} from "./lib/wishes.mjs";
import { hashIp, verifyTurnstile } from "./lib/security.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || "127.0.0.1";
const DATA_DIR = path.join(ROOT, ".local");
const DATA_FILE = path.join(DATA_DIR, "wishes.json");
const DEFAULT_RATE_LIMIT = 20;
const DEFAULT_RATE_WINDOW_MINUTES = 10;

const rateBuckets = new Map();

const MIME = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

let writeChain = Promise.resolve();

async function ensureDataFile() {
  await mkdir(DATA_DIR, { recursive: true });
  try {
    await stat(DATA_FILE);
  } catch {
    await writeFile(DATA_FILE, "[]\n", "utf8");
  }
}

async function readWishes() {
  try {
    const raw = await readFile(DATA_FILE, "utf8");
    return sanitizeWishes(JSON.parse(raw));
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function writeWishes(wishes) {
  const temp = `${DATA_FILE}.${process.pid}.tmp`;
  await writeFile(temp, `${JSON.stringify(wishes, null, 2)}\n`, "utf8");
  await rename(temp, DATA_FILE);
}

/** Serialise read-modify-write so two submissions cannot clobber each other. */
function withWishesLock(task) {
  const run = writeChain.then(task, task);
  writeChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function sendJson(res, status, body, extraHeaders = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(payload),
    "x-content-type-options": "nosniff",
    ...extraHeaders,
  });
  res.end(payload);
}

function sendText(res, status, message) {
  res.writeHead(status, {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(message);
}

function turnstileSettings() {
  const siteKey = process.env.TURNSTILE_SITE_KEY || "";
  const secret = process.env.TURNSTILE_SECRET || "";
  return {
    siteKey,
    secret,
    enabled: Boolean(siteKey && secret),
    misconfigured: Boolean(siteKey) !== Boolean(secret),
  };
}

function rateSettings() {
  const configuredLimit = Number.parseInt(process.env.WISH_RATE_LIMIT, 10);
  const configuredWindow = Number.parseInt(process.env.WISH_RATE_WINDOW_MINUTES, 10);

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

async function enforceRateLimit(ip) {
  if (!ip) return { ok: true };

  const { limit, windowMs } = rateSettings();
  const now = Date.now();
  const bucket = Math.floor(now / windowMs);
  const key = `${await hashIp(ip)}:${bucket}`;
  const count = rateBuckets.get(key) || 0;

  if (count >= limit) {
    return {
      ok: false,
      retryAfter: Math.ceil((windowMs - (now % windowMs)) / 1000),
    };
  }

  rateBuckets.set(key, count + 1);
  if (rateBuckets.size > 5000) {
    for (const oldKey of rateBuckets.keys()) {
      rateBuckets.delete(oldKey);
      if (rateBuckets.size < 2500) break;
    }
  }

  return { ok: true };
}

async function readJsonBody(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw new Error("TOO_LARGE");
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function handleConfig(req, res) {
  if (req.method !== "GET") {
    res.setHeader("allow", "GET");
    sendJson(res, 405, { error: "Method not allowed." });
    return;
  }
  const turnstile = turnstileSettings();
  sendJson(res, 200, {
    turnstileEnabled: turnstile.enabled,
    turnstileSiteKey: turnstile.enabled ? turnstile.siteKey : "",
  });
}

async function handleApi(req, res) {
  if (req.method === "GET") {
    try {
      const wishes = await readWishes();
      sendJson(res, 200, { wishes });
    } catch (error) {
      console.error("Could not read wishes:", error);
      sendJson(res, 500, { error: "The wish table is unavailable right now." });
    }
    return;
  }

  if (req.method !== "POST") {
    res.setHeader("allow", "GET, POST");
    sendJson(res, 405, { error: "Method not allowed." });
    return;
  }

  const type = req.headers["content-type"] || "";
  if (!type.includes("application/json")) {
    sendJson(res, 415, { error: "Unsupported request." });
    return;
  }

  let text;
  try {
    text = await readJsonBody(req);
  } catch (error) {
    if (error.message === "TOO_LARGE") {
      sendJson(res, 413, { error: "That wish is too long." });
      return;
    }
    throw error;
  }

  let input;
  try {
    input = JSON.parse(text);
  } catch {
    sendJson(res, 400, { error: "That wish could not be read." });
    return;
  }

  if (typeof input.website === "string" && input.website.trim()) {
    sendJson(res, 201, { ok: true, wish: null });
    return;
  }

  const turnstile = turnstileSettings();
  if (turnstile.misconfigured) {
    console.error("Turnstile is misconfigured: set both TURNSTILE_SITE_KEY and TURNSTILE_SECRET.");
    sendJson(res, 503, { error: "Wish verification is not configured correctly." });
    return;
  }

  if (turnstile.enabled) {
    const verification = await verifyTurnstile(
      input.turnstileToken,
      "",
      turnstile.secret
    );
    if (!verification.ok) {
      sendJson(res, verification.status || 400, { error: verification.error });
      return;
    }
  }

  const rate = await enforceRateLimit(req.socket.remoteAddress || "");
  if (!rate.ok) {
    sendJson(
      res,
      429,
      { error: "Too many wishes from this connection. Please try again later." },
      { "retry-after": String(rate.retryAfter || 60) }
    );
    return;
  }

  const result = normalizeWish(input);
  if (result.error) {
    sendJson(res, 400, { error: result.error });
    return;
  }

  try {
    const wish = await withWishesLock(async () => {
      const wishes = await readWishes();
      const next = makeWish(result.wish);
      wishes.unshift(next);
      await writeWishes(wishes.slice(0, MAX_WISHES));
      return next;
    });
    sendJson(res, 201, { wish });
  } catch (error) {
    console.error("Could not save wish:", error);
    sendJson(res, 500, { error: "Your wish could not be saved. Please try again." });
  }
}

async function serveStatic(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    sendText(res, 405, "Method not allowed");
    return;
  }

  const segments = pathname.split("/").filter(Boolean);
  const blockedRoots = new Set(["functions", "lib"]);
  if (
    segments.some((segment) => segment.startsWith(".")) ||
    pathname === "/server.mjs" ||
    (segments[0] && blockedRoots.has(segments[0]))
  ) {
    sendText(res, 404, "Not found");
    return;
  }

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    sendText(res, 400, "Bad request");
    return;
  }

  let filePath = path.resolve(ROOT, `.${decoded === "/" ? "/index.html" : decoded}`);
  if (filePath !== ROOT && !filePath.startsWith(`${ROOT}${path.sep}`)) {
    sendText(res, 403, "Forbidden");
    return;
  }

  try {
    let info = await stat(filePath);
    if (info.isDirectory()) {
      filePath = path.join(filePath, "index.html");
      info = await stat(filePath);
    }
    if (!info.isFile()) throw new Error("Not a file");

    res.writeHead(200, {
      "content-type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "content-length": info.size,
      "cache-control": "no-cache",
      "x-content-type-options": "nosniff",
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(filePath).pipe(res);
  } catch {
    sendText(res, 404, "Not found");
  }
}

await ensureDataFile();

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/config" || url.pathname === "/api/config/") {
      handleConfig(req, res);
      return;
    }
    if (url.pathname === "/api/wishes" || url.pathname === "/api/wishes/") {
      await handleApi(req, res);
      return;
    }
    await serveStatic(req, res, url.pathname);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) {
      sendText(res, 500, "Server error");
    } else {
      res.destroy();
    }
  }
});

server.listen(PORT, HOST, () => {
  const turnstile = turnstileSettings();
  const rate = rateSettings();
  console.log(`Wish site running at http://localhost:${PORT}`);
  console.log(`Local wishes file: ${path.relative(ROOT, DATA_FILE)}`);
  console.log(
    `Turnstile: ${turnstile.enabled ? "enabled" : "disabled"}${
      turnstile.misconfigured ? " (misconfigured: set both keys)" : ""
    }`
  );
  console.log(`Rate limit: ${rate.limit} per ${rate.windowMs / 60000} minutes per IP`);
  console.log("Production uses the Cloudflare Pages Function in functions/api/wishes.js.");
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `Port ${PORT} is already in use. Stop the other server or run: PORT=${PORT + 1} node server.mjs`
    );
  } else {
    console.error(error);
  }
  process.exit(1);
});
