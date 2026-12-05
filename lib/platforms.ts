export type Platform = "chesscom" | "lichess";
export type Control = "bullet" | "blitz" | "rapid" | "classical" | "daily" | "other";
export type Outcome = "win" | "draw" | "loss";
export type Side = "white" | "black";

export const PROVIDER = { chesscom: "Chess.com", lichess: "Lichess" } as const;
export const CONTROL: Record<Control, string> = {
  bullet: "Пуля", blitz: "Блиц", rapid: "Рапид", classical: "Классика", daily: "По переписке", other: "Другой",
};
export const CONTROLS: Control[] = ["rapid", "blitz", "bullet", "classical", "daily", "other"];
export const OUTCOME: Record<Outcome, string> = { win: "Победа", draw: "Ничья", loss: "Поражение" };

export type PublicGame = {
  id: string;
  platform: Platform;
  url: string;
  date: number;
  control: Control;
  rated: boolean;
  white: string;
  black: string;
  userSide: Side | null;
  outcome: Outcome | null;
  result: "1-0" | "0-1" | "1/2-1/2";
  rating: number | null;
  opening: string | null;
  eco: string | null;
  timeLoss: boolean;
  pgn: string;
};

export type PlatformProfile = {
  platform: Platform;
  username: string;
  name: string | null;
  title: string | null;
  url: string;
  total: number | null;
  ratings: { control: Control; rating: number; best: number | null; played: number | null; provisional?: boolean }[];
  games: PublicGame[];
};

const usernamePattern = /^[a-zA-Z0-9_-]{1,30}$/;
export function isPlatform(value: unknown): value is Platform { return value === "chesscom" || value === "lichess"; }

function permittedUrl(input: string): URL | null {
  const clean = input.trim();
  if (clean.length > 240) return null;
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(clean) ? clean : "https://" + clean);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port) return null;
    return url;
  } catch { return null; }
}

export function profileInput(input: string, preferred: Platform): { platform: Platform; username: string } | null {
  const clean = input.trim().replace(/^@/, "");
  if (usernamePattern.test(clean)) return { platform: preferred, username: clean };
  const url = permittedUrl(clean);
  if (!url) return null;
  const host = url.hostname.replace(/^www\./, "");
  const matched = host === "chess.com" ? /^\/member\/([a-z0-9_-]{1,30})\/?$/i.exec(url.pathname)
    : host === "lichess.org" ? /^\/@\/([a-z0-9_-]{1,30})\/?$/i.exec(url.pathname) : null;
  return matched ? { platform: host === "chess.com" ? "chesscom" : "lichess", username: matched[1] } : null;
}

export type GameLink = { platform: "lichess"; id: string } | { platform: "chesscom"; id: string; kind: "live" | "daily" };
export function gameLink(input: string): GameLink | null {
  const url = permittedUrl(input);
  if (!url) return null;
  const host = url.hostname.replace(/^www\./, "");
  if (host === "lichess.org") {
    const id = /^\/([a-zA-Z0-9]{8})(?:\/(?:white|black))?\/?$/.exec(url.pathname)?.[1];
    return id ? { platform: "lichess", id } : null;
  }
  if (host === "chess.com") {
    const match = /^\/(?:analysis\/)?game\/(live|daily)\/(\d{1,20})\/?$/.exec(url.pathname);
    if (match) return { platform: "chesscom", kind: match[1] === "live" ? "live" : "daily", id: match[2] };
  }
  return null;
}

export function normalizeControl(value: unknown): Control {
  if (value === "correspondence") return "daily";
  if (value === "ultraBullet") return "bullet";
  return CONTROLS.includes(value as Control) ? value as Control : "other";
}

export function opponentOf(game: PublicGame) { return game.userSide === "white" ? game.black : game.white; }
const dateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" });
export function dateLabel(date: number) {
  return dateFormat.format(date);
}

function record(games: PublicGame[]) {
  const wins = games.filter(g => g.outcome === "win").length;
  const draws = games.filter(g => g.outcome === "draw").length;
  const losses = games.filter(g => g.outcome === "loss").length;
  const played = wins + draws + losses;
  return { wins, draws, losses, played, winRate: played ? Math.round(wins * 100 / played) : null };
}

export function recentSummary(games: PublicGame[]) {
  const totals = record(games);
  const sides = {
    white: record(games.filter(g => g.userSide === "white")),
    black: record(games.filter(g => g.userSide === "black")),
  };
  const byOpening = new Map<string, { name: string; games: PublicGame[] }>();
  for (const game of games) {
    if (!game.opening) continue;
    const key = game.opening.toLowerCase();
    const previous = byOpening.get(key);
    if (previous) previous.games.push(game);
    else byOpening.set(key, { name: game.opening, games: [game] });
  }
  const openings = [...byOpening.values()].map(({ name, games: gamesForOpening }) => ({
    name, ...record(gamesForOpening),
  })).sort((a, b) => b.played - a.played || a.name.localeCompare(b.name)).slice(0, 4);
  const timeLosses = games.filter(g => g.timeLoss && g.outcome === "loss").length;
  const comparedSides = sides.white.played >= 4 && sides.black.played >= 4;
  const sideSpread = (sides.white.winRate ?? 0) - (sides.black.winRate ?? 0);
  const targetSide = sideSpread > 0 ? "black" : "white";
  const recentLoss = games.find(g => g.outcome === "loss");

  const insight = timeLosses >= 2
    ? { title: "Следи за часами", text: "Поражений по времени в выборке — " + timeLosses + ". Начни с такой партии и посмотри, где позиция стала сложнее.", game: games.find(g => g.timeLoss && g.outcome === "loss") }
    : comparedSides && Math.abs(sideSpread) >= 25
      ? { title: targetSide === "black" ? "Проверь партии чёрными" : "Проверь партии белыми",
          text: "В этой выборке доля побед белыми и чёрными отличается на " + Math.abs(sideSpread) + " п. п. Начни с одного разбора за сторону с меньшей долей побед.",
          game: games.find(g => g.userSide === targetSide && g.outcome === "loss") }
      : recentLoss
        ? { title: "Найди первый перелом", text: "Открой последнее поражение и сравни свой ход с линией движка в первой критической позиции.", game: recentLoss }
        : games.length
          ? { title: "Проверь решающий момент", text: "Разбери последнюю партию. Посмотри, какой ход сильнее всего изменил оценку.", game: games[0] }
          : null;
  return { totals, sides, openings, timeLosses, insight };
}

export function ratingSeries(games: PublicGame[], control: Control) {
  return games
    .filter(g => g.control === control && g.rated && g.rating !== null)
    .sort((a, b) => a.date - b.date)
    .map((game, index) => ({ index, date: dateLabel(game.date), rating: game.rating as number }));
}
