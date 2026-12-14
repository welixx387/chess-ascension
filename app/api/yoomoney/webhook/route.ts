import {walletRequest,notificationsOpen} from "@/lib/wallet-server";
import {receiveTransfer} from "@/lib/yoomoney-webhook";

export const runtime="nodejs";
export async function POST(req:Request) {
  // Existing orders can settle even when new orders are paused.
  const key=notificationsOpen()?process.env.YOOMONEY_NOTIFICATION_SECRET:undefined;
  return receiveTransfer(req,key,notice=>walletRequest("settle",notice));
}
