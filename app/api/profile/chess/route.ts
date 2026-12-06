import { z } from "zod";
import { body, json, sameOrigin } from "@/lib/http";
import { profileInput } from "@/lib/platforms";
import { publicProfile, PublicChessError } from "@/lib/public-chess";
import { session } from "@/lib/supabase";

export const maxDuration = 30;
const payload = z.object({ platform:z.enum(["chesscom","lichess"]), user:z.string().trim().min(1).max(240) });
async function change(req: Request, remove: boolean) {
  if (!sameOrigin(req)) return json({ error:"Недопустимый источник запроса." },403);
  const account = await session();
  if (!account) return json({ error:"Войди в аккаунт академии." },401);
  const links = account.db.from("chess_profile_links");
  if (remove) {
    const {error} = await links.delete().eq("user_id",account.user.id);
    return error ? json({error:"Не удалось открепить профиль."},503) : json({ok:true});
  }
  const value = payload.safeParse(await body(req,2048).catch(()=>null));
  const select = value.success && profileInput(value.data.user,value.data.platform);
  if (!select) return json({error:"Проверь ник или ссылку на профиль."},400);
  try {
    const profile = await publicProfile(select.platform, select.username, req.signal);
    const {error} = await links.upsert({
      user_id:account.user.id, platform:profile.platform, username:profile.username, updated_at:new Date().toISOString()
    }, {onConflict:"user_id"});
    return error ? json({error:"Не удалось сохранить профиль."},503) : json(profile);
  } catch (error) {
    return error instanceof PublicChessError ? json({error:error.message}, error.status)
      : json({error:"Площадка не ответила. Попробуй позже."},502);
  }
}
export const POST = (req:Request) => change(req,false);
export const DELETE = (req:Request) => change(req,true);
