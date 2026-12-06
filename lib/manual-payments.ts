import "server-only";
import { authReady, serverAuth } from "./supabase";

export type ManualPlan = "pro" | "lifetime";

export const manualPlan = (value: unknown): ManualPlan | undefined =>
  value === "pro" || value === "lifetime" ? value : undefined;

export type ManualOrder = {
  id: string;
  plan: ManualPlan;
  amount_minor: number;
  status: "created" | "pending" | "changes_requested" | "approved" | "canceled";
  preview: boolean;
  phone: string;
  bank: string;
  sender: string | null;
  transferred_at: string | null;
  note: string | null;
  review_note: string | null;
  created_at: string;
  access_until: string | null;
  support_email: string;
};

type CheckoutInfo = {
  enabled: boolean;
  plans: { slug: ManualPlan; amount_minor: number; active: boolean }[];
  seller: { name: string; inn: string; email: string; bank: string } | null;
};

export async function manualCheckoutInfo(): Promise<CheckoutInfo> {
  const paused = {enabled: false, plans: [], seller: null};
  if (!authReady()) return paused;
  const db = await serverAuth();
  const {data, error} = await db.rpc("manual_checkout_info");
  if (error || !data) return paused;
  return data as CheckoutInfo;
}
