"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Activity, BookOpen, ChartNoAxesCombined, CircleUserRound, Clock3, Crosshair, ExternalLink, ListFilter, Search } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  CONTROL, CONTROLS, dateLabel, opponentOf, OUTCOME, profileInput, PROVIDER, ratingSeries, recentSummary,
  type Control, type Platform, type PlatformProfile, type PublicGame,
} from "@/lib/platforms";

type Props = { onReview: (game: PublicGame) => void; initialPlatform?: Platform; initialUser?: string };
const number = Intl.NumberFormat("ru-RU");

export default function ProfileAnalysis({ onReview, initialPlatform = "chesscom", initialUser = "" }: Props) {
  const [platform, setPlatform] = useState<Platform>(initialPlatform);
  const [user, setUser] = useState(initialUser);
  const [profile, setProfile] = useState<PlatformProfile>();
  const [mode, setMode] = useState<"all" | Control>("all");
  const [chartMode, setChartMode] = useState<Control>("rapid");
  const [visible, setVisible] = useState(8);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const available = CONTROLS.filter(control => profile?.games.some(g => g.control === control));
  const gameData = useMemo(() => profile?.games.filter(g => mode === "all" || g.control === mode) ?? [], [profile, mode]);
  const summary = useMemo(() => recentSummary(gameData), [gameData]);
  const chartControl = mode === "all" ? chartMode : mode;
  const graph = useMemo(() => ratingSeries(gameData, chartControl), [gameData, chartControl]);

  async function search(event: FormEvent) {
    event.preventDefault();
    const selection = profileInput(user, platform);
    if (!selection) { setError("Введи ник или вставь ссылку на публичный профиль."); return; }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setPlatform(selection.platform); setBusy(true); setError("");
    try {
      const query = new URLSearchParams({ platform: selection.platform, user: selection.username });
      const response = await fetch("/api/analysis/profile?" + query, { signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Профиль недоступен.");
      const result = data as PlatformProfile;
      if (controller.signal.aborted) return;
      setProfile(result); setMode("all"); setVisible(8);
      const chartControl = CONTROLS.find(control => result.games.filter(g => g.control === control && g.rated && g.rating !== null).length > 1);
      setChartMode(chartControl || result.ratings[0]?.control || "rapid");
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Не удалось получить профиль.");
    } finally {
      if (request.current === controller) { request.current = null; setBusy(false); }
    }
  }

  return <section className="profile-studio" aria-label="Анализ профиля">
    <form className="profile-search studio-pane" onSubmit={search}>
      <div className="profile-search-intro">
        <span className="pane-icon"><CircleUserRound size={20}/></span>
        <div><h2>Публичный профиль</h2><p>Ник или ссылка. Вход на площадку не нужен.</p></div>
      </div>
      <div className="segmented profile-platform" aria-label="Шахматная площадка">
        {(["chesscom", "lichess"] as const).map(p =>
          <button key={p} type="button" aria-pressed={platform === p} onClick={() => setPlatform(p)}>
            <span className="platform-dot" aria-hidden/>{PROVIDER[p]}
          </button>)}
      </div>
      <label className="profile-search-input">
        <Search size={18} aria-hidden />
        <input aria-label="Ник или ссылка на профиль" placeholder={platform === "chesscom" ? "Ник или chess.com/member/…" : "Ник или lichess.org/@/…"} value={user} maxLength={240} onChange={event => setUser(event.target.value)} required/>
      </label>
      <button className="button profile-submit" disabled={!user.trim() || busy}><Search size={17} aria-hidden/>{busy ? "Загрузка…" : "Найти профиль"}</button>
      {error && <p className="studio-message bad" role="alert">{error}</p>}
      {busy && <p className="studio-message" role="status">Загружаем рейтинги и завершённые партии…</p>}
    </form>

    {!profile && <div className="studio-brief">
      <article><ChartNoAxesCombined size={21}/><h3>Динамика рейтинга</h3><p>Рапид, блиц и пуля по отдельности. Только результаты из публичных записей.</p></article>
      <article><BookOpen size={21}/><h3>Последние партии</h3><p>Победы и поражения за каждый цвет, частые дебюты и фильтр по контролю.</p></article>
      <article><Crosshair size={21}/><h3>Точка для разбора</h3><p>Выбери партию из списка и найди критические моменты со Stockfish.</p></article>
    </div>}

    {profile && <div className="profile-results" aria-busy={busy}>
      <section className="profile-result-heading">
        <div className="profile-identity">
          <div className="profile-avatar" aria-hidden>{profile.username.slice(0, 2).toUpperCase()}</div>
          <div>
            <p className="platform-label">{PROVIDER[profile.platform]}{profile.title ? " · " + profile.title : ""}</p>
            <h2>{profile.username}</h2>
            <p>{profile.name || (profile.total !== null ? number.format(profile.total) + " партий на площадке" : "Публичная статистика")}</p>
          </div>
        </div>
        <a className="button secondary small" href={profile.url} target="_blank" rel="noreferrer">Профиль на {PROVIDER[profile.platform]} <ExternalLink size={15} aria-hidden/></a>
      </section>

      {profile.ratings.length > 0 && <div className="ratings-grid" aria-label="Текущие рейтинги">
        {profile.ratings.map(item => <article className="studio-pane rating-tile" key={item.control}>
          <div><Clock3 size={15}/><span>{CONTROL[item.control]}</span></div>
          <strong>{number.format(item.rating)}{item.provisional ? "?" : ""}</strong>
          <p>{item.best !== null ? "Пик " + number.format(item.best)
            : item.played !== null ? number.format(item.played) + " игр" : "Текущий рейтинг"}</p>
        </article>)}
      </div>}

      <div className="sample-header">
        <div><h2>Последние партии</h2>{gameData.length > 0 && <p>{gameData.length} в выборке · {dateLabel(gameData.at(-1)!.date)} — {dateLabel(gameData[0].date)}</p>}</div>
        {available.length > 0 && <label className="field sample-filter"><span><ListFilter size={15}/> Контроль времени</span>
          <select aria-label="Контроль времени" value={mode} onChange={event => { setMode(event.target.value as "all" | Control); setVisible(8); }}>
            <option value="all">Все контроли</option>
            {available.map(control => <option value={control} key={control}>{CONTROL[control]}</option>)}
          </select>
        </label>}
      </div>

      {!gameData.length && <div className="studio-pane studio-empty"><BookOpen size={22}/><p>В последних публичных архивах нет завершённых партий в стандартные шахматы.</p></div>}

      {!!gameData.length && <>
        <div className="profile-grid">
          <div className="studio-pane outcomes-panel">
            <h3>Результаты</h3>
            <div className="outcome-ratio" aria-label="Доли побед, ничьих и поражений">
              {(["wins", "draws", "losses"] as const).map(key => <span className={key} key={key} style={{flexGrow:summary.totals[key]}}/>)}
            </div>
            <dl className="outcome-legend">
              <div><dt>Победы</dt><dd className="wins">{summary.totals.wins}</dd></div>
              <div><dt>Ничьи</dt><dd className="draws">{summary.totals.draws}</dd></div>
              <div><dt>Поражения</dt><dd className="losses">{summary.totals.losses}</dd></div>
            </dl>
            <div className="side-breakdown">{(["white", "black"] as const).map(color => <div key={color}>
              <span><i className={"side-token " + color} aria-hidden/>{color === "white" ? "Белыми" : "Чёрными"}</span>
              <b>{summary.sides[color].winRate === null ? "—" : summary.sides[color].winRate + "% побед"}</b>
              <small>{summary.sides[color].played} игр</small>
            </div>)}</div>
            {summary.timeLosses > 0 && <p className="fine-note">Поражения по времени · {summary.timeLosses}</p>}
          </div>
          <div className="studio-pane trend-panel">
            <div className="trend-head"><div><h3>Рейтинг в партиях</h3><p>Только рейтинговые партии одного контроля</p></div>
              {mode === "all" && available.length > 0 && <select aria-label="Контроль для графика" value={chartControl} onChange={event => setChartMode(event.target.value as Control)}>
                {Array.from(new Set([chartControl, ...available])).map(control => <option key={control} value={control}>{CONTROL[control]}</option>)}
              </select>}
            </div>
            {graph.length > 1 ? <ResponsiveContainer width="100%" height={176} initialDimension={{width:460,height:176}}>
              <LineChart data={graph} margin={{top:10,right:10,bottom:0,left:0}}>
                <CartesianGrid vertical={false} stroke="#373732"/>
                <XAxis dataKey="index" tick={{fill:"#a9a69d"}} tickFormatter={p => graph[Number(p)]?.date ?? ""} minTickGap={30}/>
                <YAxis width={47} domain={["dataMin - 10", "dataMax + 10"]} tick={{fill:"#a9a69d"}}/>
                <Tooltip labelFormatter={p => graph[Number(p)]?.date ?? ""} formatter={v => [typeof v === "number" ? number.format(v) : "—","Рейтинг"]} contentStyle={{background:"#242421",border:"1px solid #6d624e"}}/>
                <Line type="linear" dataKey="rating" stroke="#f1cf8a" strokeWidth={2} dot={graph.length < 10} activeDot={{r:5}} isAnimationActive={false}/>
              </LineChart>
            </ResponsiveContainer> : <div className="chart-empty"><Activity size={21}/><p>Для графика нужно хотя бы две рейтинговые партии этого контроля.</p></div>}
          </div>
        </div>

        <div className="profile-grid profile-insights">
          <article className="studio-pane openings-panel">
            <h3>Частые дебюты</h3>
            {summary.openings.length
              ? <ul>{summary.openings.map(({ name, played, wins, draws, losses }) => <li key={name}>
                  <span>{name}</span><small>{played} игр · {wins} / {draws} / {losses}</small>
                </li>)}</ul>
              : <p className="studio-message">В исходных записях нет названий дебютов.</p>}
            {summary.openings.length > 0 && <p className="fine-note">Победы / ничьи / поражения по каждой группе.</p>}
          </article>
          {summary.insight && <article className="studio-pane insight-panel">
            <span className="pane-icon"><Crosshair size={20}/></span><h3>{summary.insight.title}</h3>
            <p>{summary.insight.text}</p>
            {summary.insight.game && <button className="button small" onClick={() => onReview(summary.insight!.game!)}>Разобрать выбранную</button>}
          </article>}
        </div>

        <section className="studio-pane games-panel" aria-label="Список партий">
          <div className="games-table-head"><span>Соперник и дебют</span><span>Результат</span><span>Дата</span><span/></div>
          {gameData.slice(0, visible).map(game => <article className="game-row" key={game.id}>
            <div className="opponent-cell"><i className={"side-token " + game.userSide} title={game.userSide === "white" ? "Играл белыми" : "Играл чёрными"}/><div>
              <strong>{opponentOf(game)}</strong><small>{game.opening || "Дебют не указан"} · {CONTROL[game.control]}</small>
            </div></div>
            <span className={"result-pill " + game.outcome}>{game.outcome ? OUTCOME[game.outcome] : game.result}</span>
            <time dateTime={new Date(game.date).toISOString()}>{dateLabel(game.date)}</time>
            <button type="button" className="button secondary small" onClick={() => onReview(game)}>Разобрать</button>
          </article>)}
          {gameData.length > visible && <button className="button secondary small games-more" onClick={() => setVisible(visible + 8)}>Показать ещё</button>}
        </section>
      </>}
    </div>}
    <p className="analysis-credit">Публичные данные Chess.com и Lichess. Chess Ascension — независимый сервис.</p>
  </section>;
}
