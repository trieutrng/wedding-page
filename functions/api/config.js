/**
 * Public runtime configuration. The Turnstile site key is public by design;
 * the secret key never leaves the function environment.
 */
export async function onRequestGet({ env }) {
  const enabled = Boolean(env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET);
  const body = {
    turnstileEnabled: enabled,
    turnstileSiteKey: enabled ? env.TURNSTILE_SITE_KEY : "",
  };

  return new Response(JSON.stringify(body), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
