"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {session} from "@/lib/supabase";
import {sellerInfo} from "@/lib/yoomoney";

export async function publishReceipt(form:FormData){
  const account=await session();
  if(!account?.owner)redirect("/profile");
  const order=z.uuid().safeParse(form.get("id"));
  const link=String(form.get("link")??"").trim().replace(/\/$/,"");
  const seller=sellerInfo(process.env);
  if(!order.success || !seller || form.get("sent")!=="yes" ||
    !link.startsWith("https://lknpd.nalog.ru/api/v1/receipt/"+seller.inn+"/") ||
    !/^https:\/\/lknpd\.nalog\.ru\/api\/v1\/receipt\/\d{12}\/[a-zA-Z0-9_-]+\/print$/.test(link))
    redirect("/admin?receipt=invalid#sales");
  const {data,error}=await account.db.rpc("wallet_receipt",{p_order:order.data,p_url:link});
  if(error||!data)redirect("/admin?receipt=failed#sales");
  revalidatePath("/profile");
  revalidatePath("/admin");
  redirect("/admin?receipt=ok#sales");
}
