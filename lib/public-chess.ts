import { fromFen, gameFromPgn } from "./chess";
import { gameLink, normalizeControl, profileInput, PROVIDER, type GameLink, type Platform, type PlatformProfile, type PublicGame, type Side } from "./platforms";

const CHESS = "https://api.chess.com/pub/player/";
const LICHESS = "https://lichess.org";
const PROFILE_LIMIT = 30;
const DRAW = new Set(["draw", "stalemate", "agreed", "repetition", "insufficient", "50move", "timevsinsufficient"]);
const INCOMPLETE = new Set(["created", "started", "aborted", "noStart", "unknownFinish"]);
const AGENT = "Chess Ascension/1.0 (https://chess-ascension-two.vercel.app)";

export class PublicChessError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function upstream(url: string, provider: Platform, signal: AbortSignal, accept = "application/json") {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: accept, "User-Agent": AGENT },
      redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(6500)]), next: { revalidate: 300 },
    });
  } catch {
    throw new PublicChessError(PROVIDER[provider] + " не ответил вовремя. Повтори попытку.", 503);
  }
  if (response.status === 404 || response.status === 410) {
    throw new PublicChessError("В " + PROVIDER[provider] + " не найден такой публичный профиль или партия.", 404);
  }
  if (response.status === 429) throw new PublicChessError(PROVIDER[provider] + " ограничил частоту запросов. Попробуй через минуту.", 429);
  if (!response.ok) throw new PublicChessError(PROVIDER[provider] + " сейчас недоступен. Попробуй позже.", 503);
  return response;
}

type Row = Record<string, unknown>;
function object(value: unknown): Row { return value && typeof value === "object" && !Array.isArray(value) ? value as Row : {}; }
function str(value: unknown) { return typeof value === "string" ? value : ""; }
function num(value: unknown) { return typeof value === "number" && Number.isFinite(value) ? value : null; }
function clean(value: unknown, max = 110) { return str(value).trim().slice(0, max); }
function rows(value: unknown) { return Array.isArray(value) ? value.map(object) : []; }
function pgnHeader(pgn: string, tag: string) { return pgn.match(new RegExp("^\\[" + tag + ' "([^"\\r\\n]*)"\\]', "m"))?.[1] || ""; }
function openingName(source: string) {
  try {
    const last = new URL(source).pathname.split("/").filter(Boolean).at(-1) || "";
    return clean(decodeURIComponent(last).replace(/[-_]+/g, " "), 96) || null;
  } catch { return null; }
}
function outcome(side: Side | null, result: PublicGame["result"]) {
  if (!side) return null;
  return result === "1/2-1/2" ? "draw" : (side === "white" ? result === "1-0" : result === "0-1") ? "win" : "loss";
}
function knownSide(username: string, white: string, black: string): Side | null {
  if (!username) return null;
  const name = username.toLowerCase();
  return name === white.toLowerCase() ? "white" : name === black.toLowerCase() ? "black" : null;
}
function asResult(raw: string): PublicGame["result"] | null {
  return raw === "1-0" || raw === "0-1" || raw === "1/2-1/2" ? raw : null;
}

export function normalizeChessComGame(raw: Row, username: string): PublicGame | null {
  if (raw.rules !== "chess") return null;
  const w = object(raw.white), b = object(raw.black);
  const white = clean(w.username,30), black = clean(b.username,30), pgn = str(raw.pgn);
  const end = num(raw.end_time);
  const link = gameLink(str(raw.url));
  if (!white || !black || !end || !pgn || pgn.length > 45000 || link?.platform !== "chesscom") return null;
  const wResult = str(w.result), bResult = str(b.result);
  const result = wResult === "win" ? "1-0" : bResult === "win" ? "0-1"
    : DRAW.has(wResult) || DRAW.has(bResult) ? "1/2-1/2" : null;
  if (!result || asResult(pgnHeader(pgn, "Result")) !== result) return null;
  const userSide = knownSide(username, white, black);
  const own = userSide === "white" ? w : userSide === "black" ? b : {};
  const ends = str(own.result);
  return {
    id: link.kind + "-" + link.id, platform: "chesscom", url: "https://www.chess.com/game/" + link.kind + "/" + link.id,
    date: end * 1000, control: normalizeControl(raw.time_class), rated: raw.rated === true, white, black,
    userSide, result, outcome: outcome(userSide, result), rating: num(own.rating),
    opening: clean(pgnHeader(pgn, "Opening"), 96) || openingName(str(raw.eco) || pgnHeader(pgn, "ECOUrl")),
    eco: clean(pgnHeader(pgn, "ECO"), 3) || null, timeLoss: ends === "timeout", pgn,
  };
}

export function normalizeLichessGame(raw: Row, username: string): PublicGame | null {
  const id = str(raw.id), status = str(raw.status), date = num(raw.createdAt);
  const players = object(raw.players), w = object(players.white), b = object(players.black);
  const white = clean(object(w.user).name, 30) || (num(w.aiLevel) ? "ИИ Lichess" : "Белые");
  const black = clean(object(b.user).name, 30) || (num(b.aiLevel) ? "ИИ Lichess" : "Чёрные");
  if (raw.variant !== "standard" || !status || INCOMPLETE.has(status) || !date || !/^[a-zA-Z0-9]{8}$/.test(id)) return null;
  let pgn = str(raw.pgn);
  const result = raw.winner === "white" ? "1-0" : raw.winner === "black" ? "0-1"
    : DRAW.has(status) ? "1/2-1/2" : asResult(pgnHeader(pgn, "Result"));
  if (!result || pgn.length > 45000) return null;
  const opening = object(raw.opening);
  if (!pgn) {
    try {
      const board = fromFen(str(raw.initialFen));
      for (const move of str(raw.moves).split(" ").filter(Boolean)) board.move(move);
      if (!board.history().length) return null;
      board.setHeader("White", white);
      board.setHeader("Black", black);
      board.setHeader("Result", result);
      if (opening.name) board.setHeader("Opening", clean(opening.name));
      if (opening.eco) board.setHeader("ECO", clean(opening.eco, 3));
      pgn = board.pgn();
    } catch { return null; }
  }
  const userSide = knownSide(username, white, black);
  const own = userSide === "white" ? w : userSide === "black" ? b : {};
  return {
    id, platform: "lichess", url: LICHESS + "/" + id, date, control: normalizeControl(raw.speed || raw.perf),
    rated: raw.rated === true, white, black, userSide, result, outcome: outcome(userSide, result),
    rating: num(own.rating), opening: clean(opening.name, 96) || null, eco: clean(opening.eco, 3) || null,
    timeLoss: status === "outoftime", pgn,
  };
}

function archiveMonths(value: unknown, player: string) {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => {
    if (typeof v !== "string") return false;
    const parts = /^https:\/\/api\.chess\.com\/pub\/player\/([a-z0-9_-]{1,30})\/games\/(\d{4})\/(0[1-9]|1[0-2])$/i.exec(v);
    return parts?.[1].toLowerCase() === player.toLowerCase();
  }).sort().reverse();
}

async function chessComProfile(user: string, signal: AbortSignal): Promise<PlatformProfile> {
  const base = CHESS + encodeURIComponent(user.toLowerCase());
  // Chess.com PubAPI asks clients to make requests serially.
  const profile = object(await (await upstream(base, "chesscom", signal)).json());
  const username = clean(profile.username,30);
  if (!username || !profileInput(username, "chesscom")) throw new PublicChessError("Chess.com вернул некорректный профиль.", 502);
  const stats = object(await (await upstream(base + "/stats", "chesscom", signal)).json());
  const archives = object(await (await upstream(base + "/games/archives", "chesscom", signal)).json());
  const games: PublicGame[] = [];
  for (const url of archiveMonths(archives.archives, user).slice(0, 4)) {
    const response = object(await (await upstream(url, "chesscom", signal)).json());
    for (const row of rows(response.games).reverse()) {
      const game = normalizeChessComGame(row, username);
      if (game?.userSide) games.push(game);
    }
    if (games.length >= PROFILE_LIMIT) break;
  }
  const ratings: PlatformProfile["ratings"] = [];
  for (const control of ["rapid", "blitz", "bullet", "daily"] as const) {
    const stat = object(stats["chess_" + control]);
    const current = num(object(stat.last).rating);
    if (current === null) continue;
    const record = object(stat.record);
    const played = [record.win, record.draw, record.loss].every(n => num(n) !== null)
      ? Number(record.win) + Number(record.draw) + Number(record.loss) : null;
    ratings.push({ control, rating: current, best: num(object(stat.best).rating), played });
  }
  return {
    platform: "chesscom", username, name: clean(profile.name,50) || null, title: clean(profile.title,8) || null,
    url: "https://www.chess.com/member/" + encodeURIComponent(username), total: null,
    ratings, games: finalizeGames(games),
  };
}

function finalizeGames(games: PublicGame[]) {
  return [...new Map(games.map(game => [game.id, game])).values()].sort((a,b) => b.date - a.date).slice(0, PROFILE_LIMIT);
}

async function lichessProfile(user: string, signal: AbortSignal): Promise<PlatformProfile> {
  const profile = object(await (await upstream(LICHESS + "/api/user/" + encodeURIComponent(user), "lichess", signal)).json());
  const username = clean(profile.username,30);
  if (!username || !profileInput(username, "lichess")) throw new PublicChessError("Lichess вернул некорректный профиль.", 502);
  const url = LICHESS + "/api/games/user/" + encodeURIComponent(user)
    + "?max=40&ongoing=false&finished=true&opening=true&pgnInJson=true&clocks=true";
  const r = await upstream(url, "lichess", signal, "application/x-ndjson");
  const games: PublicGame[] = [];
  for (const line of (await r.text()).trim().split(/\r?\n/).filter(Boolean)) {
    const game = normalizeLichessGame(object(JSON.parse(line)), username);
    if (game?.userSide) games.push(game);
  }
  const ratings: PlatformProfile["ratings"] = [];
  const perfs = object(profile.perfs);
  for (const key of ["rapid", "blitz", "bullet", "classical", "correspondence"] as const) {
    const stat = object(perfs[key]), rating = num(stat.rating), played = num(stat.games);
    if (rating !== null && played) ratings.push({ control: normalizeControl(key), rating, best: null, played, provisional: stat.prov === true });
  }
  return {
    platform: "lichess", username, name: null, title: clean(profile.title,8) || null,
    url: LICHESS + "/@/" + encodeURIComponent(username), total: num(object(profile.count).all),
    ratings, games: finalizeGames(games),
  };
}

export function publicProfile(platform: Platform, username: string, request: AbortSignal) {
  const signal = AbortSignal.any([request, AbortSignal.timeout(20000)]);
  return platform === "chesscom" ? chessComProfile(username, signal) : lichessProfile(username, signal);
}

export async function publicGame(link: GameLink, player: string, request: AbortSignal): Promise<PublicGame> {
  const signal = AbortSignal.any([request, AbortSignal.timeout(21000)]);
  if (link.platform === "lichess") {
    const response = object(await (await upstream(
      LICHESS + "/game/export/" + encodeURIComponent(link.id) + "?pgnInJson=true&opening=true&clocks=true",
      "lichess", signal,
    )).json());
    const game = normalizeLichessGame(response, player);
    if (!game) throw new PublicChessError("Доступны только завершённые партии в стандартные шахматы.", 422);
    gameFromPgn(game.pgn);
    return game;
  }
  const user = profileInput(player, "chesscom");
  if (!user || user.platform !== "chesscom") {
    throw new PublicChessError("Для поиска по ссылке Chess.com введи ник одного из двух игроков.", 400);
  }
  const base = CHESS + encodeURIComponent(user.username.toLowerCase());
  const index = object(await (await upstream(base + "/games/archives", "chesscom", signal)).json());
  const months = archiveMonths(index.archives, user.username).slice(0, 6);
  for (const url of months) {
    const month = object(await (await upstream(url, "chesscom", signal)).json());
    const row = rows(month.games).find(g => {
      const found = gameLink(str(g.url));
      return found?.platform === "chesscom" && found.kind === link.kind && found.id === link.id;
    });
    if (!row) continue;
    const game = normalizeChessComGame(row, user.username);
    if (!game) throw new PublicChessError("Доступны только завершённые партии в стандартные шахматы.", 422);
    gameFromPgn(game.pgn);
    return game;
  }
  throw new PublicChessError("Партия не найдена в шести последних архивах игрока. Проверь ник или загрузи PGN.", 404);
}
