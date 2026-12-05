import { NextResponse } from "next/server";
import { authOrigin, emailToken } from "@/lib/auth-flow";
import { readText, sameOrigin } from "@/lib/http";
import { authReady, serverAuth } from "@/lib/supabase";

function redirect(req: Request, path: string) {
  const response = NextResponse.redirect(new URL(path, authOrigin(req.url)), 303);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export async function GET(req: Request) {
  if (!authReady()) return redirect(req, "/auth?flow=invalid");
  const query = new URL(req.url).searchParams;
  const token = emailToken(query.get("token_hash"), query.get("type"));
  if (token) return redirect(req, "/auth/confirm?" + new URLSearchParams(token));

  const code = query.get("code");
  if (code && code.length <= 4096) {
    const db = await serverAuth();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) return redirect(req, query.get("flow") === "recovery" ? "/auth?flow=password" : "/profile");
  }
  return redirect(req, "/auth?flow=invalid");
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return new NextResponse(null, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  if (!authReady()) return redirect(req, "/auth?flow=invalid");
  if (!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return redirect(req, "/auth?flow=invalid");

  try {
    const data = new URLSearchParams(await readText(req, 2048));
    const token = emailToken(data.get("token_hash"), data.get("type"));
    if (token) {
      const db = await serverAuth();
      const { error } = await db.auth.verifyOtp(token);
      if (!error) return redirect(req, token.type === "recovery" ? "/auth?flow=password" : "/profile");
    }
  } catch { /* An incomplete form has no valid confirmation token. */ }
  return redirect(req, "/auth?flow=invalid");
}
