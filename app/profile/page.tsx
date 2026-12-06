import AccountChessAnalysis from "@/components/analysis/AccountChessAnalysis";
import { isPlatform } from "@/lib/platforms";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, ArrowRight, BookOpen, Clock3, Crosshair, GraduationCap, ListChecks, Trophy } from "lucide-react";
import { SignOut } from "@/components/AuthForm";
import { catalog, lessonId } from "@/lib/catalog";
import { THEMES } from "@/lib/levels";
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

export default async function Page() {
  const account = await session();
  if (!account) redirect("/auth");

  const user = account.user;
  const [progress, attempts, skills, diagnostics, link] = await Promise.all([
    account.db.from("lesson_progress").select("lesson_id,best_score,updated_at,completed_at").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(500),
    account.db.from("puzzle_attempts").select("solved,seconds,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(300),
    account.db.from("skill_profiles").select("motif,successes,attempts,due_at").eq("user_id", user.id),
    account.db.from("diagnostics").select("result").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1),
    account.db.from("chess_profile_links").select("platform,username").eq("user_id",user.id).maybeSingle(),
  ]);
  const pinned=link.data && isPlatform(link.data.platform) ? {platform:link.data.platform,username:String(link.data.username)} : null;

  const login = accountLogin(user.app_metadata.chess_login);
  const identity = login ?? user.email ?? "Ученик";
  const lessons = catalog().flatMap(module => module.lessons);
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
  const minutes = Math.round(tactical.reduce((sum, attempt) => sum + attempt.seconds, 0) / 60);
  const experience = completed.size * 50 + solved * 8;
  const trained = (skills.data ?? []).filter(skill => THEMES[skill.motif] && skill.attempts >= 2)
    .sort((a, b) => a.successes / a.attempts - b.successes / b.attempts);
  const weak = trained[0];
  const now = Date.now();
  const review = trained.filter(skill => skill !== weak && Date.parse(skill.due_at) < now).slice(0, 4);
  const level = diagnostics.data?.[0]?.result?.level;
  const metrics = [
    { label: "Точность решений", value: accuracy, Icon: Crosshair },
    { label: "Попытки", value: attempts.error ? "—" : format.format(tactical.length), Icon: Activity },
    { label: "Время в тактике", value: attempts.error ? "—" : format.format(minutes) + " мин", Icon: Clock3 },
    { label: "Очки опыта", value: attempts.error || progress.error ? "—" : format.format(experience), Icon: Trophy },
  ];

  return <section className="wrap subpage account-page" aria-labelledby="account-title">
    <header className="account-header">
      <div className="account-identity">
        <span className="account-avatar" aria-hidden>{identity.slice(0, 2).toUpperCase()}</span>
        <div>
          <h1 id="account-title">Личный кабинет</h1>
          <p>{identity}</p>
        </div>
      </div>
      <div className="account-actions">
        <a href="#chess-profile" className="button small secondary">Анализ профиля</a>
        {account.owner
          ? <div className="account-plan"><span>Роль</span><strong>Владелец</strong></div>
          : <Link className="account-plan" href="/pricing"><span>Тариф</span><strong>{plans[account.plan] ?? plans.free}</strong></Link>}
        {account.admin && <Link className="button secondary small" href="/admin">Управление</Link>}
        <Link className="button secondary small" href="/billing/manual">Мои оплаты</Link>
        {account.owner && <a className="button secondary small" href="https://chess-ascension-payments.vercel.app">Проверить переводы</a>}
        <SignOut/>
      </div>
    </header>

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
        <p>{weak
          ? "В теме «" + THEMES[weak.motif] + "» пока больше всего ошибок. Выбери её в тренажёре и реши пять задач."
          : "Реши несколько тактических задач. По результатам здесь появится тема для тренировки."}</p>
        {review.length > 0 && <p className="account-repeat"><strong>Повтори на неделе</strong> {review.map(skill => THEMES[skill.motif]).join(", ")}</p>}
        <div className="account-workout-links">
          <Link href="/training" className="account-workout-link">К тренажёру <ArrowRight size={16} aria-hidden/></Link>
          <Link href="/diagnostic" className="account-diagnostic-link">
            <ListChecks size={17} aria-hidden/>
            <span>{level ? "Уровень по диагностике" : "Проверить свой уровень"}</span>
            {level && <strong>{level}</strong>}
          </Link>
        </div>
      </section>
    </div>

    <section className="account-tactics" aria-labelledby="account-tactics">
      <div className="account-tactics-heading">
        <h2 id="account-tactics">Статистика тренировок</h2>
        <p>{attempts.error ? "Тактические попытки не загрузились" : tactical.length ? "Последние попытки в тактике" : "Данные появятся после первой задачи"}</p>
      </div>
      <ul className="account-metrics">{metrics.map(({ label, value, Icon }) => <li className="account-card" key={label}>
        <Icon size={18} aria-hidden/>
        <strong>{value}</strong>
        <span>{label}</span>
      </li>)}</ul>
    </section>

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
