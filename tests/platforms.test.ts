import assert from "node:assert/strict";
import { test } from "node:test";
import { gameLink, profileInput, ratingSeries, recentSummary } from "../lib/platforms";
import { normalizeChessComGame, normalizeLichessGame } from "../lib/public-chess";
import { EXAMPLE, grade, readPgn, reading, reviewedMoves, terminalReading } from "../lib/review";

const chessCom = {
  rules: "chess", url: "https://www.chess.com/game/live/123456789", pgn: EXAMPLE, end_time: 1700000000,
  time_class: "rapid", rated: true, eco: "https://www.chess.com/openings/Italian-Game-Classical-Variation",
  white: { username: "Opponent", result: "win", rating: 1480 },
  black: { username: "Student", result: "timeout", rating: 1458 },
};

const lichess = {
  id: "Legacy76", variant: "standard", status: "resign", winner: "white", createdAt: 1700000050000,
  speed: "blitz", rated: true, opening: { name: "Italian Game", eco: "C50" },
  players: { white: { user: { name: "Student" }, rating: 1603 }, black: { user: { name: "Opponent" }, rating: 1590 } },
  pgn: EXAMPLE,
};

test("profile and game links accept both providers and reject unrelated hosts and positions", () => {
  assert.deepEqual(profileInput("https://lichess.org/@/Student/", "chesscom"), { platform: "lichess", username: "Student" });
  assert.deepEqual(profileInput("www.chess.com/member/student", "lichess"), { platform: "chesscom", username: "student" });
  assert.deepEqual(gameLink("lichess.org/Legacy76/black#14"), { platform: "lichess", id: "Legacy76" });
  assert.deepEqual(gameLink("https://chess.com/analysis/game/daily/123456789"), { platform: "chesscom", kind: "daily", id: "123456789" });
  for (const invalid of ["https://lichess.org.evil/Legacy76", "https://lichess.org@elsewhere.org/Legacy76", "https://lichess.org/study/Legacy76", "https://chess.com:8080/game/live/123"])
    assert.equal(gameLink(invalid), null);
  assert.equal(profileInput("chess.com/game/live/123", "chesscom"), null);
});

test("public game normalization resolves side, result and rating for completed standard games", () => {
  const chessGame = normalizeChessComGame(chessCom, "student");
  assert.equal(chessGame?.userSide, "black");
  assert.equal(chessGame?.outcome, "loss");
  assert.equal(chessGame?.rating, 1458);
  assert.equal(chessGame?.timeLoss, true);
  assert.equal(chessGame?.opening, "Italian Game Classical Variation");
  assert.equal(normalizeChessComGame({ ...chessCom, rules: "chess960" }, "student"), null);
  assert.equal(normalizeChessComGame({ ...chessCom, pgn: EXAMPLE.replace('"1-0"', '"*"') }, "student"), null);

  const lichessGame = normalizeLichessGame(lichess, "STUDENT");
  assert.equal(lichessGame?.userSide, "white");
  assert.equal(lichessGame?.outcome, "win");
  assert.equal(lichessGame?.rating, 1603);
  assert.equal(lichessGame?.opening, "Italian Game");
  assert.equal(normalizeLichessGame({ ...lichess, status: "started" }, "Student"), null);
  const withMoves = normalizeLichessGame({ ...lichess, pgn: "", moves: "e4 e5 Nf3 Nc6" }, "Student");
  assert.equal(readPgn(withMoves!.pgn).frames.length, 5);
});

test("profile summaries distinguish results by side and keep rating controls separate", () => {
  const a = normalizeChessComGame(chessCom, "Student")!;
  const b = normalizeLichessGame(lichess, "Student")!;
  const c = { ...a, id: "second", date: a.date + 60000, rating: 1442 };
  const summary = recentSummary([c, b, a]);
  assert.equal(summary.totals.losses, 2);
  assert.equal(summary.sides.white.winRate, 100);
  assert.equal(summary.insight?.game?.id, c.id);
  assert.deepEqual(ratingSeries([c, b, { ...c, rated: false }, a], "rapid").map(p => p.rating), [1458, 1442]);
});

test("game review handles mate and attributes evaluation loss to the player who moved", () => {
  const { frames } = readPgn(EXAMPLE);
  assert.equal(frames.length, 16);
  assert.equal(frames.at(-1)?.san, "Nd5#");
  assert.equal(terminalReading(frames.at(-1)!.fen)?.value, 15);
  assert.equal(reading({ cp: 120, index: 1, depth: 10, pv: [] }, frames[1].fen).value, -1.2);
  const evaluations = [0.2, -2, 1.4].map(value => ({ value, depth: 12, pv: [] }));
  const moves = reviewedMoves(frames, evaluations);
  assert.deepEqual(moves.map(m => [m.label, m.side, m.loss]), [["1. e4", "w", 2.2], ["1… e5", "b", 3.4]]);
  assert.equal(grade(moves[1].loss).code, "blunder");
});
