import { json } from "@/lib/http";
import { isPlatform, profileInput } from "@/lib/platforms";
import { publicProfile, PublicChessError } from "@/lib/public-chess";

export const maxDuration = 30;

export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const platform = query.get("platform");
  const value = query.get("user") || "";
  const selection = profileInput(value, isPlatform(platform) ? platform : "chesscom");
  if (!selection) return json({ error: "Введи ник или публичную ссылку Chess.com или Lichess." }, 400);

  try {
    return json(await publicProfile(selection.platform, selection.username, req.signal));
  } catch (error) {
    return error instanceof PublicChessError
      ? json({ error: error.message }, error.status)
      : json({ error: "Не удалось получить данные профиля. Попробуй позже." }, 502);
  }
}
