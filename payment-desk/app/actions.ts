"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ownerSession, serverAuth } from "../lib/database";

function show(notice: string, anchor = ""): never {
  redirect("/?notice=" + notice + anchor);
}
const read = (form:FormData,name:string) => {
  const value=form.get(name);
  return typeof value==="string" ? value.trim() : "";
};

export async function signIn(form:FormData) {
  const auth=await serverAuth();
  if (!auth) show("unavailable");
  const login=read(form,"login").toLowerCase();
  const password=form.get("password");
  if (!/^[a-z0-9][a-z0-9_-]{2,23}$/.test(login) || typeof password!=="string" || !password || password.length>256) show("signin");
  // The academy stores password-based accounts under this internal email suffix.
  const result=await auth.auth.signInWithPassword({email:login+"@account.chess-ascension.invalid",password});
  if (result.error || !result.data.user) show(result.error?.status===429?"limited":"signin");
  const {data}=await auth.from("profiles").select("role").eq("user_id",result.data.user.id).maybeSingle();
  if (data?.role!=="owner") {
    await auth.auth.signOut({scope:"local"});
    show("signin");
  }
  redirect("/");
}

export async function signOut() {
  const db=await serverAuth();
  if (db) await db.auth.signOut({scope:"local"});
  redirect("/");
}

export async function saveSettings(form:FormData) {
  const account=await ownerSession();
  if (!account) show("signin");
  const {error}=await account.db.rpc("configure_manual_payments",{
    p_bank:read(form,"bank"), p_seller:read(form,"seller"), p_inn:read(form,"inn"),
    p_email:read(form,"email"), p_enabled:form.get("enabled")==="yes",
  });
  if (error) show(error.message==="incomplete_settings"?"settings_required":"settings_invalid","#settings");
  revalidatePath("/");
  show("settings_saved","#settings");
}

export async function review(form:FormData) {
  const account=await ownerSession();
  if (!account) show("signin");
  const order=read(form,"order");
  const action=read(form,"choice");
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(order) ||
      !["approve","details","decline"].includes(action)) show("review_error");
  if (action==="approve" && form.get("checked")!=="yes") show("needs_check");
  const {error}=await account.db.rpc("review_manual_payment",{
    p_order:order, p_action:action, p_reference:read(form,"reference"),
    p_note:read(form,"note"), p_seen_at:read(form,"submitted_at"),
  });
  if (error) {
    const errors:Record<string,string>={
      bank_reference_required:"reference",bank_reference_used:"duplicate",review_note_required:"note",
      order_already_reviewed:"stale",
    };
    show(errors[error.message] || "review_error");
  }
  revalidatePath("/");
  show(action==="approve"?"approved":action==="details"?"clarified":"declined");
}
