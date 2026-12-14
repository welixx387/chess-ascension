"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {receiptLink} from "@/lib/npd-receipt";
import {session} from "@/lib/supabase";
import {sellerInfo} from "@/lib/yoomoney";

export async function publishReceipt(form:FormData){
  const account=await session();
  if(!account?.owner)redirect("/profile");
  const order=z.uuid().safeParse(form.get("id"));
  const seller=sellerInfo(process.env);
  const link=receiptLink(String(form.get("link")??""),seller?.inn??"");
  if(!order.success || !link || form.get("sent")!=="yes")
    redirect("/admin?receipt=invalid#sales");
  const {data,error}=await account.db.rpc("wallet_receipt",{p_order:order.data,p_url:link});
  if(error||!data)redirect("/admin?receipt=failed#sales");
  revalidatePath("/profile");
  revalidatePath("/admin");
  redirect("/admin?receipt=ok#sales");
}
