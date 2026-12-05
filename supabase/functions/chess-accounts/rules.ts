export const accountDomain = "account.chess-ascension.invalid";
export const accountPasswordMin = 12;
export const accountPasswordMax = 72;

export function accountLogin(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const login = value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{2,23}$/.test(login) ? login : null;
}

export function accountAddress(login: string) {
  return login + "@" + accountDomain;
}

export function validAccountPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= accountPasswordMin
    && new TextEncoder().encode(value).length <= accountPasswordMax;
}

export function recoveryCode(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 64) return null;
  const code = value.replace(/[\s-]/g, "").toLowerCase();
  return /^[0-9a-f]{32}$/.test(code) ? code : null;
}

export const learnerOperations = ["claim_puzzle", "record_puzzle", "record_lesson", "record_diagnostic"] as const;
export type LearnerOperation = (typeof learnerOperations)[number];
export const adminOperations = ["admin_snapshot", "admin_price", "admin_promo"] as const;
export type AdminOperation = (typeof adminOperations)[number];

export function isSiteAdministrator(role: unknown): role is "admin" | "owner" {
  return role === "admin" || role === "owner";
}
