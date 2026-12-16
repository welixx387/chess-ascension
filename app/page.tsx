import {OnlineCount} from "@/components/Online";
import {Metal,ModeArt} from "@/components/ModeArt";
import {modes} from "@/lib/round";
import Link from "next/link";
import { ArrowRight, BookOpen, ChartNoAxesCombined, CircleUserRound, Crosshair, ListChecks, Swords } from "lucide-react";
import Demo,{Showcase} from "@/components/Demo";
import { catalog, getPuzzles } from "@/lib/catalog";
import { LEVELS } from "@/lib/levels";
import { openingCourses } from "@/lib/openings";
import "./home.css";

export const dynamic = "force-static";

const tools = [
  { href: "/analysis", Icon: CircleUserRound, title: "Анализ профиля", description: "Статистика Chess.com и Lichess" },
  { href: "/analysis?mode=game", Icon: ChartNoAxesCombined, title: "Разбор партии", description: "Оценка ходов и ошибок со Stockfish" },
  { href: "/training", Icon: Crosshair, title: "Тактика", description: "Задачи по теме и сложности" },
  { href: "/play", Icon: Swords, title: "Игра с движком", description: "Тренировочная партия против Stockfish" },
] as const;

const format = new Intl.NumberFormat("ru-RU");
const plural = new Intl.PluralRules("ru-RU");
function countLabel(value: number, labels: [string, string, string]) {
  const form = plural.select(value);
  return labels[form === "one" ? 0 : form === "few" ? 1 : 2];
}

export default function Home() {
  const modules = catalog();
  const free = modules.flatMap(m=>m.lessons).filter(l=>l.free).length;
  const lessons = modules.reduce((count, module) => count + module.lessons.length, 0);
  const puzzles = getPuzzles().length;
  const facts = [
    { count: lessons, label: countLabel(lessons, ["интерактивный урок", "интерактивных урока", "интерактивных уроков"]) },
    { count: puzzles, label: countLabel(puzzles, ["тактическая задача", "тактические задачи", "тактических задач"]) },
    { count: LEVELS.length, label: countLabel(LEVELS.length, ["уровень подготовки", "уровня подготовки", "уровней подготовки"]) },
  ];

  return <div className="academy-home">
    <div className="hero-stage"><section className="wrap home-intro" aria-labelledby="home-title">
      <div className="home-copy">
        <div className="home-topline"><p className="home-eyebrow">Шахматная академия</p><OnlineCount/></div>
        <h1 id="home-title">Научись играть <em>в шахматы</em></h1>
        <p className="home-lead">Начни с мата в один ход. Научись видеть угрозы, разыгрывать дебюты и находить упущенные шансы в своих партиях.</p>
        <div className="home-actions">
          <Link href="/academy/01-01" className="button"><BookOpen size={18} aria-hidden/> Первый урок</Link>
          <Link href="/diagnostic" className="button secondary"><ListChecks size={18} aria-hidden/> Проверить свой уровень</Link>
        </div>
      </div>
      <div className="home-preview" id="demo"><Demo/></div>
    </section></div>

    <section className="wrap home-section" id="practice" aria-labelledby="practice-title">
      <Metal/>
      <div className="home-section-heading">
       <h2 id="practice-title">Сыграй серию</h2>
       <Link className="home-text-link" href="/training?daily=1">Задача дня <ArrowRight size={17}/></Link>
      </div>
      <div className="mode-row">{modes.slice(0,4).map(m=>
       <Link className="mode-tile" key={m.id} href={"/training?mode="+m.id}>
        <ModeArt mode={m.id}/><span><b>{m.title}</b><small>{m.detail}</small></span><i><ArrowRight size={14}/></i>
       </Link>)}</div>
      <ul className="home-tools">{tools.map(({ href, Icon, title, description }) => (
        <li key={href}><Link href={href}>
          <span className="home-tool-icon"><Icon size={20} aria-hidden/></span>
          <span className="home-tool-copy"><strong>{title}</strong><span>{description}</span></span>
          <ArrowRight className="home-link-arrow" size={18} aria-hidden/>
        </Link></li>
      ))}</ul>
    </section>

    <section className="wrap home-section" aria-labelledby="course-title">
      <div className="home-section-heading">
        <h2 id="course-title">Программа обучения</h2>
        <Link className="home-text-link" href="/academy">Вся программа <ArrowRight size={17} aria-hidden/></Link>
      </div>
      <ul className="home-facts" aria-label="Объём основной программы">
        {facts.map(({ count, label }) => <li key={label}><strong>{format.format(count)}</strong> {label}</li>)}
      </ul>
      <ol className="home-levels" aria-label="Уровни курса">
        {LEVELS.map(([name, range], index) => <li key={name}>
          <Link prefetch={false} href={"/academy?level=" + index}>
            <span className="home-level-dot" aria-hidden>{index+1}</span>
            <span className="home-level-name">{name}</span>
            <span className="home-level-range">{range}</span><span className="level-purpose">{LEVELS[index][2]}</span>
          </Link>
        </li>)}
      </ol>
      <Link href="/academy#openings" className="home-opening-link">
        <span className="home-tool-icon"><BookOpen size={20} aria-hidden/></span>
        <span className="home-tool-copy"><strong>Курсы по дебютам</strong><span>{openingCourses.length} курсов за белых и чёрных · разборы на доске и тесты</span></span>
        <ArrowRight className="home-link-arrow" size={18} aria-hidden/>
      </Link>
    </section>

    <section className="wrap home-section" aria-labelledby="free-title">
      <Showcase/>
      <div className="home-free">
        <div>
          <h2 id="free-title">Что доступно бесплатно</h2>
          <p>Начать можно без аккаунта. В кабинете сохраняются результаты занятий.</p>
          <Link href="/pricing" className="button secondary">Смотреть тарифы <ArrowRight size={17} aria-hidden/></Link>
        </div>
        <ul className="home-free-list">
          <li>{free} {countLabel(free, ["урок", "урока", "уроков"])} основной программы</li>
          <li><Link href="/academy/openings/82">Испанская партия</Link> и <Link href="/academy/openings/93">Элиен-гамбит</Link></li>
          <li>Диагностика и тактические задачи</li>
          <li>Анализ профиля, разбор партии и игра с движком</li>
        </ul>
      </div>
    </section>

    <section className="wrap home-section home-questions" aria-labelledby="faq-title">
      <h2 id="faq-title">Частые вопросы</h2>
      <div className="faq">
        <details><summary>Я никогда не играл. С чего начать?</summary><p>Открой первый урок. В нём есть правила, интерактивная доска и проверка знаний.</p></details>
        <details><summary>У меня уже есть рейтинг. Как выбрать уровень?</summary><p>Пройди диагностику или выбери свой диапазон в программе обучения.</p></details>
        <details><summary>Можно ли учиться с телефона?</summary><p>Да. Выбери фигуру и поле двумя касаниями или перетащи фигуру.</p></details>
      </div>
    </section>
  </div>;
}
