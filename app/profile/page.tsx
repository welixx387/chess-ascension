import {PaymentHistory, loadPaymentHistory, billingPage, dateTime} from "@/components/Billing";
import { activityWeek, duration, recommendations, trainingLink } from "@/lib/training";
import AccountChessAnalysis from "@/components/analysis/AccountChessAnalysis";
import { isPlatform } from "@/lib/platforms";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpen, Clock3, Crosshair, GraduationCap, ListChecks, Trophy } from "lucide-react";
import { SignOut } from "@/components/AuthForm";
import { catalog, lessonId } from "@/lib/catalog";
import { THEMES,placementNames } from "@/lib/levels";
import { openingCourses } from "@/lib/openings";
import { session } from "@/lib/supabase";
import { accountLogin } from "@/supabase/functions/chess-accounts/rules";

export const metadata = { title: "Личный кабинет" };
export const dynamic = "force-dynamic";

const plans: Record<string, string> = { free: "Бесплатный", pro: "PRO", lifetime: "LIFETIME" };
const format = new Intl.NumberFormat("ru-RU");
const date = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Moscow",
});
type LessonProgress = { lesson_id: string; updated_at: string; completed_at: string | null; best_score: number };

function ProgressMeter({ label, completed, total }: { label: string; completed: number; total: number }) {
  return <div className="account-meter">
    <div><span>{label}</span><strong>{completed} <small>из {total}</small></strong></div>
    <progress aria-label={label} max={total || 1} value={completed}/>
  </div>;
}

function LessonHistory({ rows, titles }: { rows: LessonProgress[]; titles: Map<string, string> }) {
  return <ul className="account-history-list">{rows.map(item => {
    const title = titles.get(item.lesson_id);
    return <li key={item.lesson_id}>
      <div>
        {title ? <Link href={"/academy/" + item.lesson_id}>{title}</Link> : <strong>{item.lesson_id}</strong>}
        <time dateTime={item.updated_at}>{date.format(new Date(item.updated_at))}</time>
      </div>
      <span className="account-lesson-status" data-complete={Boolean(item.completed_at)}>{item.completed_at ? "Освоен" : "На повторение"}</span>
      <strong className="account-score">{item.best_score}%</strong>
    </li>;
  })}</ul>;
}

export default async function Page({searchParams}:{searchParams:Promise<{payments?:string}>}) {
  const account = await session();
  if (!account) redirect("/auth");

  const page=billingPage((await searchParams).payments);
  const user = account.user;
  const [progress, attempts, skills, diagnostics, link, player, history, tests] = await Promise.all([
    account.db.from("lesson_progress").select("lesson_id,best_score,updated_at,completed_at").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(500),
    account.db.from("puzzle_attempts").select("solved,seconds,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(300),
    account.db.from("skill_profiles").select("motif,successes,attempts,due_at").eq("user_id", user.id),
    account.db.from("diagnostics").select("result").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1),
    account.db.from("chess_profile_links").select("platform,username").eq("user_id",user.id).maybeSingle(),
    account.db.from("profiles").select("puzzle_rating").eq("user_id",user.id).maybeSingle(),
    loadPaymentHistory(account,page),
    account.db.from("test_attempts").select("lesson_id,score,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(14),
  ]);
  const pinned=link.data && isPlatform(link.data.platform) ? {platform:link.data.platform,username:String(link.data.username)} : null;

  const login = accountLogin(user.app_metadata.chess_login);
  const identity = login ?? user.email ?? "Ученик";
  const modules=catalog();
  const lessons = modules.flatMap(module => module.lessons);
  const openings = openingCourses.flatMap(course => course.chapters.map((lesson) => ({
    id: lessonId(course.id, lesson.number), title: lesson.title, free: course.free,
  })));
  const allLessons = [...lessons, ...openings];
  const titles = new Map(allLessons.map(lesson => [lesson.id, lesson.title]));
  const rows = progress.data ?? [];
  const completed = new Set(rows.filter(row => row.completed_at).map(row => row.lesson_id));
  const accessible = allLessons.filter(lesson => lesson.free || account.plan !== "free" || account.admin);
  const latest = rows.find(row => !row.completed_at && accessible.some(lesson => lesson.id === row.lesson_id));
  const nextLesson = progress.error ? undefined : (accessible.find(lesson => lesson.id === latest?.lesson_id)
    ?? accessible.find(lesson => !completed.has(lesson.id)));

  const tactical = attempts.data ?? [];
  const solved = tactical.filter(attempt => attempt.solved).length;
  const accuracy = tactical.length ? Math.round(solved / tactical.length * 100) + "%" : "—";
  const time = tactical.reduce((sum, attempt) => sum + attempt.seconds, 0);
  const experience = completed.size * 50 + solved * 8;
  const rating: number | null = player.data?.puzzle_rating ?? null;
  const now = Date.now();
  const week = activityWeek(tactical, now);
  const peak = Math.max(1, ...week.map(d => d.count));
  const active = week.filter(d => d.count > 0).length;
  const { weak, review } = recommendations(skills.data ?? [], now);
  const latestTest = diagnostics.data?.[0]?.result;
  const level = placementNames[latestTest?.index] ?? latestTest?.level;
  const metrics = [
    { label: "Точность решений", value: accuracy, Icon: Crosshair },
    { label: "Решено без подсказок", value: attempts.error ? "—" : solved + " из " + tactical.length, Icon: ListChecks },
    { label: "Время в тактике", value: attempts.error ? "—" : duration(time), Icon: Clock3 },
    { label: "Рейтинг тактики", value: rating === null ? "—" : format.format(rating), Icon: Trophy },
  ];

  return <section className="wrap subpage account-page" aria-labelledby="account-title">
    <header className="account-header">
      <div className="account-identity">
        <span className="account-avatar" aria-hidden>{identity.slice(0, 2).toUpperCase()}</span>
        <div>
          <h1 id="account-title">Личный кабинет</h1>
          <p>{identity}{!attempts.error && !progress.error && <span className="account-xp" title="50 за урок и 8 за решение без подсказки среди последних 300 попыток"> · {format.format(experience)} XP</span>}</p>
        </div>
      </div>
      <div className="account-actions">
        {account.owner
          ? <div className="account-plan"><span>Роль</span><strong>Владелец</strong></div>
          : <Link className="account-plan" href="/pricing"><span>Тариф</span><strong>{plans[account.plan] ?? plans.free}{account.proUntil && " до "+dateTime(account.proUntil)+" МСК"}</strong></Link>}
        {account.admin && <Link className="button secondary small" href="/admin">Управление</Link>}
        <Link className="button secondary small" href="#payments">Мои оплаты</Link>
        {account.owner && <a className="button secondary small" href="https://chess-ascension-payments.vercel.app">Проверить переводы</a>}
        <SignOut/>
      </div>
    </header>

    <nav className="account-jumps" aria-label="Разделы кабинета">
      <a href="#account-tactics">Статистика</a>
      <a href="#chess-profile">Анализ профиля</a>
      <a href="#learning-map">Карта прогресса</a>
      <a href="#account-history">История уроков</a>
      <Link href="/training?daily=1">Задача дня <ArrowRight size={15} aria-hidden/></Link>
    </nav>

    <div className="account-overview">
      <section className="account-card account-progress" aria-labelledby="account-progress">
        <div className="account-card-heading">
          <span className="account-section-icon"><GraduationCap size={21} aria-hidden/></span>
          <h2 id="account-progress">Учебный прогресс</h2>
        </div>
        {progress.error ? <p role="status">Не удалось загрузить прогресс по урокам.</p> : <div className="account-meters">
          <ProgressMeter label="Основная программа" completed={lessons.filter(lesson => completed.has(lesson.id)).length} total={lessons.length}/>
          <ProgressMeter label="Дебютные курсы" completed={openings.filter(lesson => completed.has(lesson.id)).length} total={openings.length}/>
        </div>}
        <div className="account-continue">
          <div>
            <span>{nextLesson ? "Следующий урок" : "Академия"}</span>
            <strong>{nextLesson?.title ?? (progress.error ? "Открой программу" : "Доступные уроки пройдены")}</strong>
          </div>
          <Link className="button" href={nextLesson ? "/academy/" + nextLesson.id : "/academy"}>
            {nextLesson ? (rows.length ? "Продолжить" : "Начать урок") : "К программе"} <ArrowRight size={17} aria-hidden/>
          </Link>
        </div>
      </section>

      <section className="account-card account-next" aria-labelledby="account-next">
        <div className="account-card-heading">
          <span className="account-section-icon"><Crosshair size={20} aria-hidden/></span>
          <h2 id="account-next">Следующая тренировка</h2>
        </div>
        {skills.error ? <p role="status">Не удалось загрузить результаты по темам. Можно начать смешанную тренировку.</p> :
          weak ? <div className="account-focus">
            <h3>{THEMES[weak.motif]}</h3>
            <p>Без подсказок решено {weak.successes} из {weak.attempts}. Это самая низкая точность среди тем с двумя и более попытками.</p>
          </div> : <p>{tactical.length ? "Продолжай решать задачи на разные темы. Здесь появятся рекомендации по твоим ошибкам." : "Реши несколько задач. По результатам подберём тему для тренировки."}</p>}
        {review.length > 0 && <div className="account-repeat">Пора повторить
          <div>{review.map(skill => <Link key={skill.motif} href={trainingLink(skill.motif, rating)}>{THEMES[skill.motif]}</Link>)}</div>
        </div>}
        <div className="account-workout-links">
          <Link href={trainingLink(weak?.motif ?? "", rating)} className="account-workout-link">
            {weak ? "Тренировать тему" : "Начать тренировку"} <ArrowRight size={16} aria-hidden/>
          </Link>
          <Link href="/diagnostic" className="account-diagnostic-link">
            <ListChecks size={17} aria-hidden/>
            <span>{level ? "Уровень по диагностике" : "Проверить свой уровень"}</span>
            {level && <strong>{level}</strong>}
          </Link>
          {diagnostics.error && <p role="status">Результат диагностики временно недоступен.</p>}
        </div>
      </section>
    </div>

    <section id="learning-map" className="account-card asc-map">
      <h2>Карта прогресса</h2>
      {!progress.error&&<>
      <p>Основная программа · Светлые сегменты означают пройденные уроки. Выбери модуль, чтобы продолжить.</p>
      <div className="asc-modules">{modules.filter(m=>m.lessons.length).map(m=>{
        const count=m.lessons.filter(l=>completed.has(l.id)).length;
        const next=m.lessons.find(l=>!completed.has(l.id))??m.lessons[0];
        return <Link key={m.id} prefetch={false} href={"/academy/"+next.id} data-complete={count===m.lessons.length}>
          <span>{m.id}. {m.title}</span><b>{count}/{m.lessons.length}</b>
          <span className="asc-segments">{m.lessons.map(l=><i key={l.id} data-complete={completed.has(l.id)}/>)}</span>
        </Link>
      })}</div>
      <details><summary>Дебютные курсы</summary><div className="asc-modules">{openingCourses.map(c=>{
        const ids=c.chapters.map(x=>lessonId(c.id,x.number));
        const count=ids.filter(id=>completed.has(id)).length;
        return <Link prefetch={false} key={c.id} href={"/academy/openings/"+c.id}><span>{c.title}</span><b>{count}/{ids.length}</b>
        <span className="asc-segments">{ids.map(id=><i key={id} data-complete={completed.has(id)}/>)}</span></Link>
      })}</div></details>
      </>}
      {!!skills.data?.length&&<details><summary>Точность по темам</summary>
      <div className="asc-skills">{skills.data.filter(s=>s.attempts&&THEMES[s.motif]).sort((a,b)=>a.successes/a.attempts-b.successes/b.attempts).map(s=>
        <div key={s.motif}><Link href={trainingLink(s.motif,rating)}>{THEMES[s.motif]}</Link><progress aria-label={THEMES[s.motif]} value={s.successes} max={s.attempts}/>{s.successes} / {s.attempts}</div>)}</div></details>}
      <h3>Последние тесты</h3>
      {tests.error?<p>Не удалось загрузить попытки.</p>:tests.data?.length?
      <div className="asc-history">{tests.data.slice().reverse().map((t,i)=>{
        const d=new Date(t.created_at);
        const title=(titles.get(t.lesson_id)??t.lesson_id)+" · "+date.format(d)+" · "+t.score+"%";
        return <Link key={i} href={"/academy/"+t.lesson_id} prefetch={false} title={title} aria-label={title}>
        <b>{t.score}%</b><i style={{height:Math.max(2,t.score)+"px"}}/><small>{d.toLocaleDateString("ru-RU",{day:"2-digit",month:"2-digit",timeZone:"Europe/Moscow"})}</small></Link>
      })}</div>:<p>Здесь появятся результаты сохранённых попыток.</p>}
      {nextLesson&&<div className="asc-path">
        <Link href={"/academy/"+nextLesson.id}>1 · {nextLesson.title}</Link>
        <Link href={trainingLink(weak?.motif??"",rating)}>2 · {weak?THEMES[weak.motif]:"Практика тактики"}</Link>
        <Link href="/analysis">3 · Разбор своей партии →</Link>
      </div>}
    </section>
    <section className="account-tactics" aria-labelledby="account-tactics">
      <div className="account-tactics-heading">
        <h2 id="account-tactics">Статистика тренировок</h2>
        <p>{attempts.error ? "Тактические попытки не загрузились" : tactical.length ? tactical.length === 300 ? "Последние 300 попыток · МСК" : "Все попытки · МСК" : "Данные появятся после первой задачи"}</p>
      </div>
      <ul className="account-metrics">{metrics.map(({ label, value, Icon }) => <li className="account-card" key={label}>
        <Icon size={18} aria-hidden/>
        <strong>{value}</strong>
        <span>{label}</span>
      </li>)}</ul>
      {!attempts.error && <div className="account-card account-activity">
        <div>
          <h3>Активность за неделю</h3>
          <p>Дней с тренировками · {active} из 7</p>
          {tactical.length === 300 && week.reduce((n, d) => n + d.count, 0) === 300 && <p>Показаны только последние 300 попыток.</p>}
          <p className="account-legend"><span>Решено</span><span>С ошибкой или подсказкой</span></p>
        </div>
        <ol aria-label="Задачи за последние семь дней">{week.map(d =>
          <li key={d.day} title={d.date + " · решено " + d.solved + " из " + d.count}>
            <span className="sr-week">{d.date}, решено {d.solved} из {d.count}</span>
            <b aria-hidden>{d.count}</b>
            <div aria-hidden><i style={{height:(d.count-d.solved)*100/peak+"%"}}/><i style={{height:d.solved*100/peak+"%"}}/></div>
            <time aria-hidden dateTime={d.day}>{d.label}</time>
          </li>)}</ol>
      </div>}
    </section>

    <PaymentHistory account={account} page={page} history={history}/>

    {link.error ? <p id="chess-profile" role="alert">Не удалось загрузить привязку. Обнови страницу.</p>
      : <AccountChessAnalysis key={user.id} pinned={pinned}/>}
    <section className="account-card account-history" aria-labelledby="account-history">
      <div className="account-card-heading">
        <span className="account-section-icon"><BookOpen size={20} aria-hidden/></span>
        <h2 id="account-history">История уроков</h2>
      </div>
      {progress.error ? <p>Не удалось загрузить историю. Обнови страницу.</p> : rows.length ? <>
        <LessonHistory rows={rows.slice(0, 6)} titles={titles}/>
        {rows.length > 6 && <details>
          <summary>Показать предыдущие уроки</summary>
          <LessonHistory rows={rows.slice(6)} titles={titles}/>
        </details>}
      </> : <p>После первого теста здесь появятся результат и ссылка на урок.</p>}
    </section>
  </section>;
}
