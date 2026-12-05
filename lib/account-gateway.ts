import "server-only";
import { createHmac } from "node:crypto";
import { supabaseEnv } from "./supabase-env";
import { serviceDb, serviceReady } from "./supabase";
import type { LearnerOperation } from "@/supabase/functions/chess-accounts/rules";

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

export async function accountGateway(payload: Record<string, unknown>): Promise<{ status: number; result: GatewayResult }> {
  const config = gatewayConfig();
  if (!config) return { status: 503, result: {} };
  try {
    const response = await fetch(new URL("/functions/v1/chess-accounts", config.url), {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: config.key, "x-chess-server-key": config.serverKey },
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
