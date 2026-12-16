import "server-only";

export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    || process.env.SUPABASE_PUBLISHABLE_KEY
    || process.env.SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

export function supabaseServiceKey() {
  return process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
}

export const authCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

// Only the public Realtime endpoint and a publishable key may reach the browser.
export function presenceConfig() {
  const config = supabaseEnv();
  if (!config?.key.startsWith("sb_publishable_")) return null;
  const url = new URL(config.url);
  if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") return null;
  const protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return {
    endpoint: protocol + "//" + url.host + "/realtime/v1",
    publishableKey: config.key,
    room: process.env.VERCEL_ENV === "production" ? "site-online-v1" : "test-online-v1",
  };
}
