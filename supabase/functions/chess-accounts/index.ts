import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import {
  accountAddress, accountLogin, adminOperations, isSiteAdministrator, learnerOperations, recoveryCode,
  validAccountPassword, type AdminOperation, type LearnerOperation,
} from "./rules.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  || JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default;
const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const encoder = new TextEncoder();
const hex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
const sha256 = async (value: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function equalDigest(left: string, right: string) {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

async function jsonInput(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) throw Error("Missing body");
  const decoder = new TextDecoder();
  let length = 0;
  let raw = "";
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) return JSON.parse(raw + decoder.decode()) as Record<string, unknown>;
    length += chunk.value.length;
    if (length > 16000) { await reader.cancel(); throw Error("Body too large"); }
    raw += decoder.decode(chunk.value, { stream: true });
  }
}

Deno.serve(async req => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const bearer = req.headers.get("x-chess-server-key") ?? "";
  if (!/^[0-9a-f]{64}$/.test(bearer)) return json({ error: "Forbidden" }, 403);

  try {
    const { data: config, error: configError } = await db.from("chess_runtime_settings")
      .select("digest").eq("key", "account_gateway").maybeSingle();
    if (configError) return json({ error: "Service unavailable" }, 503);
    if (!config || !equalDigest(await sha256(bearer), config.digest)) return json({ error: "Forbidden" }, 403);

    let input: Record<string, unknown>;
    try { input = await jsonInput(req); } catch { return json({ error: "Invalid request" }, 400); }
    if (!input || typeof input !== "object") return json({ error: "Invalid request" }, 400);
    if (input.action === "progress") {
      if (typeof input.actor !== "string" || !uuid.test(input.actor) || !learnerOperations.includes(input.operation as LearnerOperation)
          || !input.values || typeof input.values !== "object" || Array.isArray(input.values)) return json({ error: "Invalid request" }, 400);
      const { data, error } = await db.rpc(input.operation as LearnerOperation, { ...input.values, actor: input.actor });
      return error ? json({ error: "Could not save result" }, 409) : json({ data });
    }
    if (input.action === "admin") {
      const { actor, values } = input;
      const operation = input.operation as AdminOperation;
      if (typeof actor !== "string" || !uuid.test(actor) || !adminOperations.includes(operation)
          || !values || typeof values !== "object" || Array.isArray(values)) return json({ error: "Invalid request" }, 400);

      const token = req.headers.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
      if (!token) return json({ error: "Forbidden" }, 403);
      const { data: identity, error: authError } = await db.auth.getUser(token);
      if (authError?.status && authError.status >= 500) return json({ error: "Service unavailable" }, 503);
      if (identity.user?.id !== actor) return json({ error: "Forbidden" }, 403);

      const { data: profile, error: roleError } = await db.from("profiles").select("role").eq("user_id", actor).maybeSingle();
      if (roleError) return json({ error: "Service unavailable" }, 503);
      if (!isSiteAdministrator(profile?.role)) return json({ error: "Forbidden" }, 403);

      if (operation !== "admin_snapshot") {
        const { data: allowed, error: rateError } = await db.rpc("consume_rate", {
          client_key: await sha256("admin:" + actor), cap: 20, window_seconds: 60,
        });
        if (rateError) return json({ error: "Service unavailable" }, 503);
        if (!allowed) return json({ error: "Too many requests" }, 429);
      }

      const { data, error } = await db.rpc(operation, { ...values, actor });
      return error ? json({ error: "Admin operation failed" }, 503) : json({ data });
    }

    const login = accountLogin(input.login);
    if (!login || typeof input.client !== "string" || !/^[0-9a-f]{64}$/.test(input.client)) return json({ error: "Invalid request" }, 400);
    const limit = input.action === "signup" ? 8 : input.action === "recover" ? 12 : 0;
    if (!limit) return json({ error: "Invalid request" }, 400);
    const { data: allowed, error: limitError } = await db.rpc("consume_rate", {
      client_key: "chess_auth_" + input.action + "_" + input.client, cap: limit, window_seconds: 900,
    });
    if (limitError) return json({ error: "Service unavailable" }, 503);
    if (!allowed) return json({ error: "Too many requests" }, 429);

    if (input.action === "signup") {
      if (!validAccountPassword(input.password)) return json({ error: "Invalid password" }, 400);
      const code = hex(crypto.getRandomValues(new Uint8Array(16)));
      const { data, error } = await db.auth.admin.createUser({
        email: accountAddress(login), password: input.password, email_confirm: true,
        app_metadata: { chess_login: login, chess_recovery_hash: await sha256(code) },
      });
      if (error?.code === "email_exists" || error?.code === "user_already_exists") return json({ error: "Login is in use" }, 409);
      if (error || !data?.user) return json({ error: "Could not create account" }, 503);
      return json({ backup: code.match(/.{4}/g)!.join("-") });
    }

    const code = recoveryCode(input.code);
    if (!code) return json({ error: "Invalid recovery code" }, 401);
    const { data: account, error } = await db.from("chess_login_recovery").select("digest").eq("login", login).maybeSingle();
    if (error) return json({ error: "Service unavailable" }, 503);
    if (!account || !equalDigest(await sha256(code), account.digest)) return json({ error: "Invalid recovery code" }, 401);
    const { data: link, error: authError } = await db.auth.admin.generateLink({ type: "recovery", email: accountAddress(login) });
    return authError || !link?.properties?.hashed_token ? json({ error: "Could not recover account" }, 503)
      : json({ token: link.properties.hashed_token });
  } catch {
    return json({ error: "Service unavailable" }, 503);
  }
});
