import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, ChartNoAxesCombined, CircleUserRound, Crosshair, Play, Swords } from "lucide-react";
import Demo from "@/components/Demo";
import { HomeReveals } from "@/components/HomeMotion";
import { YOUTUBE_CHANNEL } from "@/lib/brand";
import { catalog, getPuzzles } from "@/lib/catalog";
import { LEVELS } from "@/lib/levels";

export const dynamic = "force-static";

const tools = [
  { href: "/analysis", Icon: CircleUserRound, title: "Анализ профиля", description: "Рейтинг, частые дебюты и результаты последних партий с Chess.com или Lichess." },
  { href: "/analysis?mode=game", Icon: ChartNoAxesCombined, title: "Разбор партии", description: "Загрузи свою партию. Stockfish покажет, где изменилась оценка и какие ходы были сильнее." },
  { href: "/training", Icon: Crosshair, title: "Тактика", description: "Выбирай тему и сложность. Решай задачи на время или до первой ошибки." },
  { href: "/play", Icon: Swords, title: "Игра с движком", description: "Сыграй против Stockfish с начальной расстановки или из учебной позиции." },
] as const;

export default function Home() {
  const lessons = catalog().reduce((count, module) => count + module.lessons.length, 0);
  const puzzles = new Intl.NumberFormat("ru-RU").format(getPuzzles().length);
  return <div className="academy-home">
    <HomeReveals/>
    <section className="home-stage">
      <div className="wrap home-stage-grid">
        <div className="academy-intro">
          <p className="stage-label"><span aria-hidden/> Шахматная академия</p>
          <h1>Шахматы<br/><em>с системой.</em></h1>
          <p className="stage-description">Учись на интерактивной доске, тренируй тактику и находи ошибки в своих партиях на Chess.com и Lichess.</p>
          <div className="stage-actions">
            <Link href="/analysis" className="button"><ChartNoAxesCombined size={19} aria-hidden/> Анализ профиля <ArrowUpRight size={17} aria-hidden/></Link>
            <Link href="/academy/01-01" className="button secondary"><BookOpen size={18} aria-hidden/> Первый урок</Link>
          </div>
          <a className="stage-jump" href="#practice"><ArrowDownRight size={17} aria-hidden/> Уроки, тактика и разбор</a>
        </div>
        <div className="stage-example" id="demo"><Demo/></div>
      </div>
    </section>

    <section className="wrap practice-section scroll-reveal" id="practice">
      <div className="practice-head"><h2>Работай над игрой</h2><Link href="/diagnostic" className="plain gold">Проверить свой уровень <ArrowRight size={16} aria-hidden/></Link></div>
      <div className="practice-grid">{tools.map(({ href, Icon, title, description }) => (
        <Link className="practice-tile" href={href} key={href}>
          <div className="practice-icon-row"><span className="pane-icon"><Icon size={20} aria-hidden/></span><ArrowUpRight size={18} aria-hidden/></div>
          <h3>{title}</h3><p>{description}</p>
        </Link>
      ))}</div>
    </section>

    <section className="course-section scroll-reveal" aria-labelledby="course-title">
      <div className="wrap">
        <div className="course-feature">
          <div className="course-copy">
            <h2 id="course-title">Программа обучения</h2>
            <p>Первые шаги, стратегия и эндшпиль. Начни с правил или выбери свой уровень по рейтингу.</p>
            <div className="course-numbers">
              <div><strong>{lessons}</strong><span>интерактивных уроков</span></div>
              <div><strong>{puzzles}</strong><span>тактических задач</span></div>
            </div>
            <Link className="button" href="/academy">Открыть программу <ArrowRight size={17} aria-hidden/></Link>
          </div>
          <div className="course-image"><img src="/hero-stage.jpg" alt="" loading="lazy" decoding="async"/></div>
        </div>
        <ul className="course-levels" aria-label="Уровни курса">
          {LEVELS.map(([name, range, goal], index) => <li key={name}><Link href={"/academy?level=" + index}>
            <span>{range}</span><strong>{name}</strong><small>{goal}</small>
          </Link></li>)}
        </ul>
      </div>
    </section>

    <section className="wrap cinema-section scroll-reveal">
      <div className="cinema-panel">
        <a className="cinema-art" href={YOUTUBE_CHANNEL} target="_blank" rel="noreferrer" aria-label="Открыть канал Chess Ascension">
          <img src="/youtube-banner.webp" alt="" loading="lazy" decoding="async" width={2048} height={1152} />
          <span className="cinema-play" aria-hidden><Play size={23} fill="currentColor"/></span>
        </a>
        <div className="cinema-copy">
          <h2>Chess Ascension<br/>на YouTube</h2>
          <a className="button secondary" href={YOUTUBE_CHANNEL} target="_blank" rel="noreferrer"><Play size={16} aria-hidden/> Смотреть канал</a>
        </div>
      </div>
    </section>

    <section className="wrap glass-section home-faq scroll-reveal">
      <div className="home-faq-lead">
        <h2>Частые вопросы</h2>
        <Link href="/pricing" className="button secondary">Тарифы и доступ</Link>
      </div>
      <div className="faq">
        <details><summary>Я никогда не играл. С чего начать?</summary><p>Открой первый урок. В нём есть правила, интерактивная доска и проверка знаний.</p></details>
        <details><summary>Можно ли учиться с телефона?</summary><p>Да. Выбери фигуру и поле двумя касаниями или перетащи фигуру.</p></details>
        <details><summary>Как выбрать уровень?</summary><p>Пройди диагностику. Она подскажет, с каких тем начать. Диапазоны рейтинга в программе помогают ориентироваться в сложности.</p></details>
        <details><summary>Что доступно бесплатно?</summary><p>Первые десять уроков, диагностика, задачи, анализ профиля и разбор партий. <Link className="gold" href="/pricing">Открыть условия доступа</Link></p></details>
      </div>
    </section>
  </div>;
}
