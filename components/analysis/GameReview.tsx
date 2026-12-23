"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Clipboard, FileUp, FlipVertical2, Gauge, Link2, Play, RotateCcw, Square, Zap } from "lucide-react";
import { CartesianGrid, ReferenceDot, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {Compare,Mini,Movie} from "@/components/Diagrams";
import {QualityTable,QualityIcon,QualityLabel} from "@/components/MoveQuality";
import {qualityByCode} from "@/lib/move-quality";
import { Board } from "@/components/Board";
import { fromFen, playUci, START, side } from "@/lib/chess";
import { engine } from "@/lib/engine";
import { CONTROL, gameLink, PROVIDER, type PublicGame } from "@/lib/platforms";
import { emptyReview, evaluationText, EXAMPLE, frameLabel, analyzeFrames, type MoveReview, phaseLabel, readPgn, reading, sanVariation, scoreText, terminalReading, type Reading, type ReviewGame } from "@/lib/review";

const SPEEDS = [
  { title: "Быстрый", depth: 10, time: 95 },
  { title: "Стандартный", depth: 13, time: 150 },
  { title: "Углублённый", depth: 16, time: 270 },
];
type Engine = ReturnType<typeof engine>;
type Mode = "links" | "pgn" | "fen";

function safeReview(game?: PublicGame): ReviewGame {
  if (game) { try { return readPgn(game.pgn); } catch { /* The importer can show an actionable error. */ } }
  return emptyReview();
}

export default function GameReview({ initial, backToProfile, played }: { played?:ReviewGame; initial?: PublicGame; backToProfile?: () => void }) {
  const [game, setGame] = useState<ReviewGame>(() => played??safeReview(initial));
  const [source, setSource] = useState(initial);
  const [cursor, setCursor] = useState(0);
  const [flipped, setFlipped] = useState(initial?.userSide === "black");
  const [input, setInput] = useState<Mode>("links");
  const [link, setLink] = useState("");
  const [player, setPlayer] = useState("");
  const [pgn, setPgn] = useState(initial?.pgn ?? "");
  const [fen, setFen] = useState("");
  const [speed, setSpeed] = useState(1);
  const [score, setScore] = useState<(Reading | null)[]>([]);
  const [variants, setVariants] = useState<Reading[]>([]);
  const [busy, setBusy] = useState<"position" | "game" | "import" | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState(initial && game.frames.length > 1 ? "Партия загружена. Запусти разбор." : "");
  const [error, setError] = useState(initial && game.frames.length === 1 ? "Запись этой партии не удалось открыть. Попробуй загрузить её в формате PGN." : "");
  const [only, setOnly] = useState<"all" | "w" | "b">(initial?.userSide === "white" ? "w" : initial?.userSide === "black" ? "b" : "all");
  const [compare,setCompare]=useState(false);
  const [preview, setPreview] = useState<{ fen: string; uci: string }>();
  const worker = useRef<Engine | null>(null);
  const request = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const boardArea = useRef<HTMLDivElement>(null);

  const frame = game.frames[cursor];
  const [moves,setMoves]=useState<MoveReview[]>([]);
  const chart = useMemo(() => score.map((r, ply) => ({ ply, value: r?.value ?? null, label: frameLabel(game.frames[ply]) })), [game.frames, score]);
  const currentMove = moves.find(m => m.ply === cursor);
  const bestLine = cursor > 0 ? score[cursor - 1]?.pv ?? [] : [];
  const critical = moves.filter(m => m.loss >= .65 && (only === "all" || m.side === only))
    .sort((a, b) => b.loss - a.loss).slice(0, 7);
  const active = variants[0] ?? score[cursor] ?? terminalReading(frame.fen);
  const dual=compare&&cursor>0&&!!bestLine[0]&&frame.uci!==bestLine[0];
  const boardScore = preview||dual ? score[cursor - 1] : active;
  const readyGame = game.frames.length > 1;
  const isChessComLink = gameLink(link)?.platform === "chesscom";

  useEffect(() => () => {
    generation.current++;
    worker.current?.close();
    request.current?.abort();
  }, []);

  useEffect(()=>{
    if(!played)return;
    const timer=setTimeout(()=>void calculate(true),0);
    return ()=>clearTimeout(timer);
  },[played]);

  function clearEngine() {
    generation.current++;
    worker.current?.close();
    worker.current = null;
    request.current?.abort();
    request.current = null;
    setBusy(null);
  }

  function jump(ply: number, revealBoard = false) {
    if(busy==="position")clearEngine();
    setCursor(Math.max(0, Math.min(game.frames.length - 1, ply)));
    setVariants([]);
    setCompare(false); setPreview(undefined);
    if (revealBoard) boardArea.current?.scrollIntoView({ block: "start" });
  }

  function togglePreview() {
    setCompare(false);
    if (preview) { setPreview(undefined); return; }
    if (!bestLine[0] || cursor === 0) return;
    const position = fromFen(game.frames[cursor - 1].fen);
    try {
      playUci(position, bestLine[0]);
      setPreview({ fen: position.fen(), uci: bestLine[0] });
    } catch { setError("В этой позиции вариант не удалось воспроизвести."); }
  }

  function loadGame(raw: string, detail?: PublicGame) {
    try {
      const loaded = readPgn(raw);
      clearEngine();
      setGame(loaded);
      setSource(detail);
      setPgn(raw);
      setFlipped(detail?.userSide === "black");
      setOnly(detail?.userSide === "white" ? "w" : detail?.userSide === "black" ? "b" : "all");
      setCursor(0);
      setVariants([]);
      setCompare(false); setPreview(undefined);
      setScore([]); setMoves([]);
      setStatus("Партия загружена · " + (loaded.frames.length - 1) + " полуходов.");
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Проверь формат PGN.");
    }
  }

  async function fetchGame(event: FormEvent) {
    event.preventDefault();
    if (busy || !link.trim()) return;
    if (!gameLink(link)) { setError("Вставь ссылку на партию Chess.com или Lichess."); return; }
    const controller = new AbortController();
    request.current = controller;
    setBusy("import"); setError(""); setStatus("Ищем завершённую партию…");
    try {
      const query = new URLSearchParams({ url: link.trim(), player: player.trim() });
      const response = await fetch("/api/analysis/game?" + query, { signal: controller.signal });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error || "Партия недоступна.");
      if (!controller.signal.aborted) loadGame(value.pgn, value as PublicGame);
    } catch (e) {
      if (!controller.signal.aborted) {
        setError(e instanceof Error ? e.message : "Не удалось получить партию.");
        setStatus("");
      }
    } finally {
      if (request.current === controller) { request.current = null; setBusy(null); }
    }
  }

  function clearBoard() {
    clearEngine();
    setGame(emptyReview()); setSource(undefined); setCursor(0); setPgn(""); setFlipped(false);
    setScore([]); setMoves([]); setVariants([]); setError(""); setStatus(""); setProgress(0); setOnly("all"); setCompare(false); setPreview(undefined);
  }

  function loadFen(event: FormEvent) {
    event.preventDefault();
    if (!fen.trim()) return;
    try {
      const view = emptyReview(fen.trim());
      clearBoard();
      setGame(view);
      setStatus("Позиция загружена.");
    } catch { setError("Проверь запись FEN и расположение королей."); }
  }

  async function calculate(full: boolean) {
    if (worker.current || busy) return;
    setCompare(false); setPreview(undefined);
    const terminal = full ? null : terminalReading(frame.fen);
    if (terminal) {
      setVariants([terminal]); setError(""); setStatus("Позиция оценена.");
      return;
    }
    const token = ++generation.current;
    const settings = SPEEDS[speed];
    let running: Engine | undefined;
    setBusy(full ? "game" : "position"); setError(""); setProgress(0);
    setStatus(full ? "Stockfish анализирует партию…" : "Stockfish считает варианты…");
    setVariants([]);
    if (full) {setScore([]); setMoves([]);}
    try {
      running = engine();
      worker.current = running;
      if (!full) {
        const result = (await running.go(frame.fen, 3, Math.min(settings.depth + 1, 17), 1800)).lines.map(line => reading(line, frame.fen));
        if (token !== generation.current) return;
        setVariants(result);
        setStatus(result.length ? "Позиция оценена." : "Движок не нашёл вариантов.");
        return;
      }

      const results=await analyzeFrames(running,game.frames,settings,(values,rows)=>{
        if(token!==generation.current)return;
        setProgress(values.length);setScore(values);setMoves(rows);
      });
      if(token!==generation.current)return;
      const target = results
        .filter(m => only === "all" || m.side === only)
        .sort((a, b) => b.loss - a.loss)[0];
      if (target) {setCompare(false); setPreview(undefined);setCursor(target.loss>=.65?target.ply:results[0].ply);}
      setStatus("Разбор готов.");
    } catch (e) {
      if (token === generation.current) { setError(e instanceof Error ? e.message : "Движок не ответил."); setStatus(""); }
    } finally {
      running?.close();
      if (token === generation.current) { worker.current = null; setBusy(null); }
    }
  }

  function copyFen() {
    if (!navigator.clipboard) { setError("Копирование в этом браузере недоступно."); return; }
    void navigator.clipboard.writeText((preview?.fen ?? frame.fen)).then(
      () => setStatus("FEN скопирован."),
      () => setError("Браузер заблокировал копирование."),
    );
  }

  return <section className="game-studio" aria-label="Разбор партии">
    <div className="review-grid">
      <div className="review-board-area" ref={boardArea}>
        <div className="review-players">
          <span className="review-player"><i className="side-token white" aria-hidden/>{game.white}</span>
          <span className="review-result">{game.result || (readyGame ? "—" : "ПОЗИЦИЯ")}</span>
          <span className="review-player"><i className="side-token black" aria-hidden/>{game.black}</span>
        </div>
        <div className="review-board-and-score">
          <div className={"evaluation-bar" + (flipped ? " flipped" : "")} aria-label={boardScore ? "Оценка позиции " + evaluationText(boardScore) : "Оценка позиции ещё не рассчитана"}>
            <span style={{ height: Math.max(5, Math.min(95, 50 + (boardScore?.value ?? 0) * 3.5)) + "%" }}/>
          </div>
          <Board quality={dual||preview?undefined:currentMove?.code} best={dual?bestLine[0]:preview?.uci||active?.pv[0]} played={dual?frame.uci:undefined} fen={dual?game.frames[cursor-1].fen:preview?.fen || frame.fen || START} flipped={flipped} marked={dual?undefined:preview?.uci || frame.uci || undefined} theme="silver"/>
        </div>
        {currentMove&&!dual&&!preview&&<div className="mq-current">
          <QualityLabel code={currentMove.code}/><strong>{currentMove.label}</strong>
          <span>{evaluationText(score[cursor-1]!)} → {evaluationText(score[cursor]!)}</span>
        </div>}
        {currentMove&&bestLine.length>0&&frame.uci!==bestLine[0]&&<>
          <button type="button" className="plain highlight" aria-pressed={dual} onClick={()=>{setPreview(undefined);setCompare(!dual)}}>{dual?"Вернуть позицию после хода":"Сравнить стрелками на доске"}</button>
          {dual&&<div className="asc-key"><span>Пунктир · {frame.san}</span><span>Stockfish · {currentMove.best}</span></div>}
        </>}
        <div className="review-board-tools">
          <button type="button" className="iconbtn" aria-label="К началу партии" disabled={cursor === 0} onClick={() => jump(0)}><ChevronFirst size={19}/></button>
          <button type="button" className="iconbtn" aria-label="Предыдущий ход" disabled={cursor === 0} onClick={() => jump(cursor - 1)}><ChevronLeft size={19}/></button>
          <span className="review-board-label">{dual?"До хода":preview ? currentMove?.best + " (вариант)" : frameLabel(frame)} <span>· {side(dual?game.frames[cursor-1].fen:preview?.fen ?? frame.fen)}</span></span>
          <button type="button" className="iconbtn" aria-label="Следующий ход" disabled={cursor === game.frames.length - 1} onClick={() => jump(cursor + 1)}><ChevronRight size={19}/></button>
          <button type="button" className="iconbtn" aria-label="К концу партии" disabled={cursor === game.frames.length - 1} onClick={() => jump(game.frames.length - 1)}><ChevronLast size={19}/></button>
          <button type="button" className="iconbtn" aria-label="Перевернуть доску" onClick={() => setFlipped(!flipped)}><FlipVertical2 size={17}/></button>
        </div>
        {readyGame && <div className="review-moves" aria-label="Ходы партии">
          {game.frames.slice(1).map((f, index) => {
            const ply = index + 1, m = moves.find(item => item.ply === ply);
            return <button type="button" key={ply} aria-pressed={cursor === ply} style={m?{color:qualityByCode[m.code].color}:undefined} onClick={() => jump(ply)}>{frameLabel(f)}{m&&<QualityIcon code={m.code}/>}</button>;
          })}
        </div>}
      </div>

      <div className="review-sidebar">
        <div className="studio-pane engine-pane">
          <div className="studio-pane-head"><span className="pane-icon"><Gauge size={18}/></span><div><h2>Stockfish</h2><p>{source ? PROVIDER[source.platform] + " · " + CONTROL[source.control] : "Расчёт на твоём устройстве"}</p></div></div>
          {(game.opening || source?.opening) && <p className="review-opening">{source?.opening || game.opening}</p>}
          <div className="review-engine-actions">
            <label className="field">Режим расчёта<select value={speed} disabled={Boolean(busy)} onChange={event => setSpeed(Number(event.target.value))}>
              {SPEEDS.map((s, i) => <option value={i} key={s.title}>{s.title}</option>)}
            </select></label>
            {busy === "game" || busy === "position" ? <button className="button secondary" onClick={() => { clearEngine(); setStatus("Расчёт остановлен."); }}><Square size={15}/> Остановить</button>
              : <button className="button" disabled={!readyGame || Boolean(busy)} onClick={() => void calculate(true)}><Play size={16}/> Разобрать партию</button>}
            <button type="button" className="button secondary small" disabled={Boolean(busy)} onClick={() => void calculate(false)}><Zap size={17}/> Оценить позицию</button>
          </div>
          {busy === "game" && <div className="review-progress"><progress value={progress} max={game.frames.length} aria-label="Прогресс разбора"/><span>{progress} / {game.frames.length} позиций</span></div>}
          {(error || status) && <p className={error ? "bad studio-message" : "studio-message"} role={error ? "alert" : "status"}>{error || status}</p>}
          {!!moves.length&&<QualityTable moves={moves} cursor={cursor} total={game.frames.length-1} jump={ply=>jump(ply,true)}/>}
          {currentMove && <div className="move-explanation">
            <QualityLabel code={currentMove.code}/>
            <strong>{currentMove.label} · {phaseLabel(frame)}</strong>
            <p>{qualityByCode[currentMove.code].hint}</p>
            <p>Оценка за белых {evaluationText(score[cursor-1]!)} → {evaluationText(score[cursor]!)}</p>
            {currentMove.best && currentMove.loss >= .65 && <>
              <p>Вариант Stockfish с предыдущей позиции · <b>{sanVariation(game.frames[cursor - 1].fen, bestLine)}</b></p>
              <button type="button" className="plain highlight" aria-pressed={Boolean(preview)} onClick={togglePreview}>{preview ? "Вернуться к партии" : "Показать лучший ход"}</button>
            </>}
          </div>}
          {currentMove&&bestLine.length>0&&frame.uci!==bestLine[0]&&<div className="asc-note">
            <strong>Два продолжения</strong>
            <p>Слева ход партии и расчёт ответа, справа линия движка. Сплошная стрелка на большой доске показывает ход Stockfish.</p>
            <Compare key={frame.fen+cursor} fen={game.frames[cursor-1].fen} left={[frame.uci,...(active?.pv??[]).slice(0,5)]} right={bestLine.slice(0,6)} bad={currentMove.loss>=.65} labels={["Партия","Stockfish"]} flip={flipped}/>
          </div>}
          {!!active?.pv.length&&!preview&&!dual&&<details className="asc-note"><summary>Проследить ответ Stockfish</summary>
            <Movie key={frame.fen+active.pv[0]} fen={frame.fen} line={sanVariation(frame.fen,active.pv,8)} flip={flipped}/>
          </details>}
          {(variants.length > 0 || active?.pv.length) ? <ol className="pv">
            {(variants.length ? variants.map(r => [r, frame.fen] as const) : active ? [[active, frame.fen] as const] : []).map(([r, position], i) => <li key={i}>
              <strong>{evaluationText(r)}</strong><span>{sanVariation(position, r.pv) || "Конечная позиция"}</span>
            </li>)}
          </ol> : null}
          {source && <div className="source-row"><a href={source.url} target="_blank" rel="noreferrer">Партия на {PROVIDER[source.platform]}</a>{backToProfile && <button className="plain highlight" onClick={backToProfile}>К профилю</button>}</div>}
        </div>

        <div className="studio-pane import-pane">
          <div className="studio-pane-head"><span className="pane-icon"><FileUp size={18}/></span><div><h2>Импорт</h2><p>Ссылка, PGN или позиция</p></div></div>
          <div className="segmented compact" aria-label="Источник партии">
            {([["links", "Ссылка"], ["pgn", "PGN"], ["fen", "FEN"]] as const).map(([m, label]) =>
              <button type="button" aria-pressed={input === m} key={m} onClick={() => { setInput(m); setError(""); }}>{label}</button>)}
          </div>
          {input === "links" && <form className="import-form" onSubmit={fetchGame}>
            <label className="field">Ссылка на партию<input value={link} maxLength={240} placeholder="lichess.org/… или chess.com/game/live/…" onChange={event => setLink(event.target.value)}/></label>
            {isChessComLink && <label className="field">Ник одного из игроков<input value={player} maxLength={80} onChange={event => setPlayer(event.target.value)} placeholder="Нужен для поиска в архиве Chess.com" required/></label>}
            <button className="button secondary small" disabled={!link.trim() || Boolean(busy)}><Link2 size={16}/> Открыть по ссылке</button>
          </form>}
          {input === "pgn" && <form className="import-form" onSubmit={event => { event.preventDefault(); if (pgn.trim()) loadGame(pgn); }}>
            <label className="field">PGN<textarea aria-label="PGN" rows={4} maxLength={45000} value={pgn} onChange={event => setPgn(event.target.value)} placeholder="Вставь запись партии"/></label>
            <div className="row"><button className="button secondary small" disabled={!pgn.trim() || Boolean(busy)}>Открыть PGN</button>
            <label className="button secondary small filebutton"><FileUp size={16}/> Файл<input aria-label="Загрузить файл PGN" type="file" accept=".pgn,.txt" disabled={Boolean(busy)} onChange={event => {
              const file = event.target.files?.[0];
              event.currentTarget.value = "";
              if (!file) return;
              if (file.size > 90000) { setError("Файл слишком большой. Нужен один PGN до 90 КБ."); return; }
              void file.text().then(text => loadGame(text), () => setError("Файл не удалось прочитать."));
            }}/></label></div>
          </form>}
          {input === "fen" && <form className="import-form" onSubmit={loadFen}>
            <label className="field">FEN<input value={fen} maxLength={120} placeholder="Вставь запись позиции" onChange={event => setFen(event.target.value)}/></label>
            <div className="row"><button className="button secondary small" disabled={!fen.trim() || Boolean(busy)}>Открыть FEN</button>
            <button className="iconbtn" type="button" aria-label="Копировать FEN" onClick={copyFen}><Clipboard size={16}/></button></div>
          </form>}
          <div className="source-row">
            <button className="plain highlight" disabled={Boolean(busy)} onClick={() => loadGame(EXAMPLE)}>Учебный пример</button>
            {readyGame && <button className="plain" onClick={clearBoard}><RotateCcw size={14}/> Очистить</button>}
          </div>
        </div>
      </div>
    </div>

    {score.length > 0 && <div className="review-results">
      <div className="studio-pane review-chart">
        <h2>График оценки</h2><p>Плюс означает перевес белых. Нажми точку, чтобы перейти к ходу.</p>
        <ResponsiveContainer width="100%" height={205} initialDimension={{ width: 450, height: 205 }}>
          <LineChart data={chart} margin={{ top: 10, bottom: 1, right: 12, left: 0 }} onClick={state => {
            const ply = Number(state?.activeLabel);
            if (state?.activeLabel !== undefined && Number.isFinite(ply)) jump(ply, true);
          }}>
            <CartesianGrid stroke="#363636" vertical={false}/>
            <XAxis dataKey="ply" tick={{fill:"#a6a6a6"}} tickFormatter={p => String(Math.ceil(Number(p) / 2))} minTickGap={22}/>
            <YAxis domain={[-15,15]} ticks={[-10,-5,0,5,10]} width={33} tick={{fill:"#a6a6a6"}}/>
            <ReferenceLine y={0} stroke="#c6c6c6"/>
            <ReferenceLine x={cursor} stroke="#e6e6e6" strokeDasharray="4 4"/>
            {critical.map(m=><ReferenceDot key={m.ply} x={m.ply} y={m.after} r={m.ply===cursor?6:4} fill={qualityByCode[m.code].color} stroke="#181818" onClick={()=>jump(m.ply,true)}/>)}
            <Tooltip formatter={v => [typeof v === "number" ? scoreText(v) : "—", "Оценка"]} labelFormatter={(p) => {
              const m=moves.find(move=>move.ply===Number(p));
              return m?m.label+" · "+qualityByCode[m.code].title:frameLabel(game.frames[Number(p)] || game.frames[0]);
            }} contentStyle={{background:"#242424",border:"1px solid #626262"}}/>
            <Line type="linear" dataKey="value" stroke="#ededed" strokeWidth={2} dot={false} activeDot={{r:5}} isAnimationActive={false}/>
          </LineChart>
        </ResponsiveContainer>
        <div className="asc-nav">
         <button disabled={!cursor} onClick={()=>jump(cursor-1)}>←</button>
         <input type="range" min={0} max={score.length-1} aria-label="Ход на графике" value={Math.min(cursor,score.length-1)} onChange={e=>jump(+e.target.value)}/>
         <button disabled={cursor>=score.length-1} onClick={()=>jump(cursor+1)}>→</button>
         <button onClick={()=>jump(cursor,true)}>{frameLabel(frame)} ↑</button>
        </div>
      </div>
      <div className="studio-pane critical-panel">
        <div className="critical-head"><div><h2>Переломные ходы</h2><p>По потере оценки для стороны на ходу</p></div>
          <select aria-label="Сторона для разбора" value={only} onChange={event => setOnly(event.target.value as typeof only)}>
            <option value="all">Обе стороны</option><option value="w">Белые</option><option value="b">Чёрные</option>
          </select>
        </div>
        {critical.length ? <div className="critical-list">{critical.map(m => <button key={m.ply} onClick={() => jump(m.ply, true)} type="button" aria-pressed={cursor === m.ply}>
          <Mini fen={game.frames[m.ply-1].fen} line={game.frames[m.ply].san} flip={flipped}/>
          <span><strong>{m.label}</strong><small><QualityLabel code={m.code}/></small></span><b>−{m.loss.toFixed(2)}</b>
        </button>)}</div> : <p className="studio-message">В рассчитанных ходах для этой стороны нет потерь от 0,65 пешки.</p>}
        <p className="fine-note">Оценки приблизительные и зависят от глубины поиска.</p>
      </div>
    </div>}
  </section>;
}
