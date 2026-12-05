import { z } from "zod";
import { accountLogin, recoveryCode, validAccountPassword } from "@/supabase/functions/chess-accounts/rules";

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;
export const EMAIL_MAX = 254;

const email = z.string().trim().max(EMAIL_MAX).pipe(z.email()).transform(value => value.toLowerCase());
const password = z.string().min(PASSWORD_MIN).max(PASSWORD_MAX);
const login = z.string().trim().toLowerCase().max(24).refine(value => accountLogin(value) !== null);

export const authRequest = z.discriminatedUnion("action", [
  z.object({ action: z.literal("signin"), email, password: z.string().min(1).max(PASSWORD_MAX) }),
  z.object({ action: z.literal("signup"), email, password }),
  z.object({ action: z.literal("reset"), email }),
  z.object({ action: z.literal("resend"), email }),
  z.object({ action: z.literal("password"), password }),
  z.object({ action: z.literal("signout") }),
  z.object({ action: z.literal("account_signin"), login, password: z.string().min(1).max(PASSWORD_MAX) }),
  z.object({ action: z.literal("account_signup"), login, password: z.string().refine(validAccountPassword) }),
  z.object({ action: z.literal("account_recover"), login, code: z.string().max(64).refine(value => recoveryCode(value) !== null) }),
]);

export function authOrigin(requestUrl: string) {
  return new URL(process.env.APP_ORIGIN || requestUrl).origin;
}

export function emailToken(token: unknown, type: unknown) {
  if ((type !== "email" && type !== "recovery") || typeof token !== "string") return null;
  return /^[\w.-]{32,160}$/.test(token) ? { token_hash: token, type } as const : null;
}
