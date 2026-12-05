import Link from "next/link";
import {
  BookOpen, ChartNoAxesCombined, Crosshair, Layers3, Play, Swords,
} from "lucide-react";
import Demo from "@/components/Demo";
import { HeroScene, HomeReveals } from "@/components/HomeMotion";
import { YOUTUBE_CHANNEL } from "@/lib/brand";
import { catalog, getPuzzles } from "@/lib/catalog";
import { LEVELS } from "@/lib/levels";

export const dynamic = "force-static";

const tools = [
  {
    href: "/training", Icon: Crosshair, title: "Тактический тренажёр",
    description: "Решай задачи по мотивам и сложности. Тренируйся на время или до первой ошибки.",
  },
  {
    href: "/analysis", Icon: ChartNoAxesCombined, title: "Анализ партии",
    description: "Открой завершённую партию из PGN и найди критические моменты со Stockfish.",
  },
  {
    href: "/play", Icon: Swords, title: "Игра с движком",
    description: "Сыграй против Stockfish с начальной расстановки или из учебной позиции.",
  },
] as const;

export default function Home() {
  const lessons = catalog().reduce((count, module) => count + module.lessons.length, 0);
  const puzzles = new Intl.NumberFormat("ru-RU").format(getPuzzles().length);
  const stats = [
    { Icon: BookOpen, value: String(lessons), label: "интерактивных уроков" },
    { Icon: Crosshair, value: puzzles, label: "тактических задач" },
    { Icon: Layers3, value: String(LEVELS.length), label: "уровней подготовки" },
    { Icon: ChartNoAxesCombined, value: "Stockfish", label: "анализ партий" },
  ];

  return <div className="home">
    <HomeReveals/>
    <section className="wrap ascension-hero">
      <div className="ascension-intro">
        <p className="eyebrow"><span aria-hidden/> ИНТЕРАКТИВНАЯ ШАХМАТНАЯ АКАДЕМИЯ</p>
        <h1>Шахматы<br/><em>с замыслом.</em></h1>
        <p className="ascension-lead">
          Научись видеть тактику, строить план и разбирать свои партии. Начни с&nbsp;правил или выбери свой уровень.
        </p>
        <div className="row hero-actions">
          <Link className="button" href="/academy/01-01"><BookOpen size={18} aria-hidden /> Начать бесплатно</Link>
          <Link className="button secondary" href="/diagnostic"><Crosshair size={18} aria-hidden /> Диагностика</Link>
        </div>
        <p className="hero-note">10 открытых уроков · без регистрации</p>
      </div>
      <div className="hero-media"><HeroScene/></div>
    </section>

    <section className="wrap home-metrics" aria-label="Возможности академии">
      <ul className="metrics-glass">{stats.map(({ Icon, value, label }) => (
        <li key={label}>
          <div className="metric-icon"><Icon size={21} aria-hidden /></div>
          <div><strong>{value}</strong><span>{label}</span></div>
        </li>
      ))}</ul>
    </section>

    <section className="day-section scroll-reveal" id="demo" aria-label="Попробуй интерактивную доску">
      <div className="wrap white-glass"><Demo/></div>
    </section>

    <section className="wrap glass-section scroll-reveal">
      <div className="section-lead">
        <div><p className="eyebrow"><span aria-hidden/> ПРОГРАММА</p><h2>Свой путь в шахматах</h2></div>
        <p>Первые шаги, тактика, стратегия и эндшпиль. Начни с уровня, который подходит тебе сейчас.</p>
      </div>
      <ul className="levels-glass" aria-label="Уровни курса">
        {LEVELS.map(([name, range, goal], index) => (
          <li key={name}>
            <Link href={"/academy?level=" + index}>
              <span className="level-range">{range}</span>
              <strong>{name}</strong>
              <span className="level-detail">{goal}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/academy" className="button secondary program-link"><Layers3 size={17} aria-hidden /> Вся программа</Link>
    </section>

    <section className="wrap glass-section toolkit-section scroll-reveal">
      <div className="section-lead"><div><p className="eyebrow"><span aria-hidden/> ПРАКТИКА</p><h2>Развивай свою игру</h2></div></div>
      <div className="toolkit-grid">
        {tools.map(({ href, Icon, title, description }) => (
          <Link className="tool-glass" href={href} key={href}>
            <span className="tool-icon"><Icon size={23} aria-hidden /></span>
            <h3>{title}</h3>
            <p>{description}</p>
          </Link>
        ))}
      </div>
    </section>

    <section className="wrap cinema-section scroll-reveal">
      <div className="cinema-panel">
        <a className="cinema-art" href={YOUTUBE_CHANNEL} target="_blank" rel="noreferrer" aria-label="Открыть канал Chess Ascension">
          <img src="/youtube-banner.webp" alt="" loading="lazy" decoding="async" width={2048} height={1152} />
          <span className="cinema-play" aria-hidden><Play size={23} fill="currentColor" /></span>
        </a>
        <div className="cinema-copy">
          <p className="eyebrow"><span aria-hidden/> YOUTUBE</p>
          <h2>Chess Ascension<br/>на YouTube</h2>
          <a className="button secondary" href={YOUTUBE_CHANNEL} target="_blank" rel="noreferrer"><Play size={16} aria-hidden /> Смотреть канал</a>
        </div>
      </div>
    </section>

    <section className="wrap glass-section home-faq scroll-reveal">
      <div className="home-faq-lead">
        <p className="eyebrow"><span aria-hidden/> ПЕРЕД ПЕРВЫМ ХОДОМ</p>
        <h2>Частые вопросы</h2>
        <Link href="/pricing" className="button secondary">Тарифы и доступ</Link>
      </div>
      <div className="faq">
        <details><summary>Я никогда не играл. С чего начать?</summary><p>Открой первый урок. В нём есть правила, интерактивная доска и проверка знаний.</p></details>
        <details><summary>Можно ли учиться с телефона?</summary><p>Да. Выбери фигуру и поле двумя касаниями или перетащи фигуру.</p></details>
        <details><summary>Как выбрать уровень?</summary><p>Пройди диагностику. Она подскажет, с каких тем начать. Диапазоны рейтинга в программе помогают ориентироваться в сложности.</p></details>
        <details><summary>Что доступно бесплатно?</summary><p>Первые десять уроков, диагностика, задачи и базовый анализ партий. <Link className="gold" href="/pricing">Открыть условия доступа</Link></p></details>
      </div>
    </section>
  </div>;
}
