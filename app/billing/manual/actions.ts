"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { session } from "@/lib/supabase";
import { manualPlan } from "@/lib/manual-payments";

const page = "/billing/manual";
const withOrder = (order: string, notice?: string) =>
  page + "?order=" + order + (notice ? "&notice=" + notice : "");

export async function startOrder(form: FormData) {
  const account = await session();
  const plan = manualPlan(form.get("plan"));
  const preview = form.get("preview") === "1";
  if (!account) redirect("/auth" + (plan ? "?checkout=" + plan + (preview ? "&preview=1" : "") : ""));
  if (!plan) redirect("/pricing");
  const {data, error} = await account.db.rpc("start_manual_payment", {
    p_plan: plan,
    p_preview: account.owner && preview,
  });
  if (error || !data) redirect(page + "?plan=" + plan + (preview ? "&preview=1" : "") + "&notice=" +
    (error?.message === "access_already_active" ? "owned" : "unavailable"));
  redirect(withOrder(data));
}

export async function submitPayment(form: FormData) {
  const account = await session();
  if (!account) redirect("/auth");
  const id = z.uuid().safeParse(form.get("order"));
  if (!id.success) redirect(page + "?notice=unavailable");
  const sender = z.string().trim().min(2).max(100).safeParse(form.get("sender"));
  const note = z.string().trim().max(280).safeParse(form.get("note") ?? "");
  const clock = form.get("paid_at");
  const stamp = typeof clock === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(clock)
    ? new Date(clock + ":00+03:00") : null;
  if (!sender.success || !note.success || !stamp || !Number.isFinite(stamp.getTime())) {
    redirect(withOrder(id.data,"invalid"));
  }
  const {error} = await account.db.rpc("submit_manual_payment", {
    p_order: id.data, p_sender: sender.data, p_time: stamp.toISOString(), p_note: note.data,
  });
  if (error) redirect(withOrder(id.data,error.message==="invalid_transfer"?"invalid":"unavailable"));
  revalidatePath(page);
  redirect(withOrder(id.data));
}

export async function cancelOrder(form: FormData) {
  const account = await session();
  if (!account) redirect("/auth");
  const id = z.uuid().safeParse(form.get("order"));
  if (!id.success || form.get("confirm")!=="yes") redirect(page + "?notice=unavailable");
  const {error} = await account.db.rpc("cancel_manual_payment", {p_order:id.data});
  revalidatePath(page);
  redirect(withOrder(id.data,error ? "unavailable" : undefined));
}
