import { json } from "@/lib/http";
import { gameLink } from "@/lib/platforms";
import { publicGame, PublicChessError } from "@/lib/public-chess";

export const maxDuration = 30;

export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const link = gameLink(query.get("url") || "");
  if (!link) return json({ error: "Вставь ссылку на завершённую партию Chess.com или Lichess." }, 400);
  try {
    return json(await publicGame(link, query.get("player") || "", req.signal));
  } catch (error) {
    return error instanceof PublicChessError
      ? json({ error: error.message }, error.status)
      : json({ error: "Не удалось открыть партию. Попробуй импортировать PGN." }, 502);
  }
}
