import "server-only";
import { createHmac } from "node:crypto";
import { supabaseEnv } from "./supabase-env";
import { serviceDb, serviceReady, type UserSession } from "./supabase";
import type { AdminOperation, LearnerOperation } from "@/supabase/functions/chess-accounts/rules";

function gatewayConfig() {
  const config = supabaseEnv();
  const key = process.env.CHESS_ACCOUNTS_TOKEN;
  return config && key && /^[0-9a-f]{64}$/.test(key) ? { ...config, serverKey: key } : null;
}

export const chessAccountsReady = () => Boolean(gatewayConfig());
export const learnerWritesReady = () => serviceReady() || chessAccountsReady();

export function accountClientHash(req: Request) {
  const ip = req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
    || req.headers.get("x-real-ip") || "unknown";
  return createHmac("sha256", process.env.CHESS_ACCOUNTS_TOKEN ?? "").update(ip.slice(0, 100)).digest("hex");
}

type GatewayResult = { backup?: string; token?: string; data?: unknown };

export async function accountGateway(payload: Record<string, unknown>, accessToken?: string): Promise<{ status: number; result: GatewayResult }> {
  const config = gatewayConfig();
  if (!config) return { status: 503, result: {} };
  try {
    const response = await fetch(new URL("/functions/v1/chess-accounts", config.url), {
      method: "POST",
      headers: {
        "Content-Type": "application/json", apikey: config.key, "x-chess-server-key": config.serverKey,
        ...(accessToken ? { Authorization: "Bearer " + accessToken } : {}),
      },
      body: JSON.stringify(payload), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000),
    });
    return { status: response.status, result: await response.json() };
  } catch { return { status: 503, result: {} }; }
}

export async function learnerWrite(operation: LearnerOperation, actor: string, values: Record<string, unknown>) {
  if (serviceReady()) return await serviceDb().rpc(operation, { ...values, actor });
  const { status, result } = await accountGateway({ action: "progress", actor, operation, values });
  return { data: result.data, error: status !== 200 };
}

export async function manageSite(operation: AdminOperation, account: NonNullable<UserSession>, values: Record<string, unknown> = {}) {
  if (!account.admin) return { status: 403, data: null };
  const actor = account.user.id;
  if (serviceReady()) {
    const { data, error } = await serviceDb().rpc(operation, { ...values, actor });
    return { status: error ? 503 : 200, data: data as unknown };
  }
  const { data } = await account.db.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { status: 403, data: null };
  const { status, result } = await accountGateway({ action: "admin", actor, operation, values }, token);
  return { status, data: result.data };
}
