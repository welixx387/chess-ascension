"use client";

import { useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, ChartNoAxesCombined, CircleUserRound, Crosshair, Menu, Play } from "lucide-react";
import { YOUTUBE_CHANNEL } from "@/lib/brand";

const sections = [
  { href: "/academy", label: "Академия", Icon: BookOpen },
  { href: "/training", label: "Тренировка", Icon: Crosshair },
  { href: "/analysis", label: "Анализ", Icon: ChartNoAxesCombined },
] as const;

export default function SiteNav() {
  const pathname = usePathname();
  const mobile = useRef<HTMLDetailsElement>(null);

  function closeMenu() {
    if (mobile.current) mobile.current.open = false;
  }

  function sectionLinks() {
    return sections.map(({ href, label, Icon }) => (
      <Link
        href={href}
        key={href}
        aria-current={pathname === href || pathname.startsWith(href + "/") ? "page" : undefined}
        onClick={closeMenu}
      >
        <Icon size={16} aria-hidden />
        <span>{label}</span>
      </Link>
    ));
  }

  return <>
    <nav className="main-nav" aria-label="Разделы сайта">
      {sectionLinks()}
    </nav>
    <div className="header-actions">
      <a href={YOUTUBE_CHANNEL} className="header-youtube" target="_blank" rel="noreferrer" aria-label="Канал Chess Ascension на YouTube">
        <Play size={14} fill="currentColor" aria-hidden /><span>YouTube</span>
      </a>
      <Link href="/profile" className="button small secondary account-link">
        <CircleUserRound size={17} aria-hidden /><span>Кабинет</span>
      </Link>
      <details className="mobile-nav" ref={mobile} onKeyDown={(event) => {
        if (event.key === "Escape") {
          closeMenu();
          mobile.current?.querySelector("summary")?.focus();
        }
      }}>
        <summary aria-label="Открыть меню"><Menu size={21} aria-hidden /></summary>
        <nav aria-label="Разделы сайта на телефоне">
          {sectionLinks()}
          <Link href="/pricing" onClick={closeMenu}>Тарифы</Link>
          <a href={YOUTUBE_CHANNEL} target="_blank" rel="noreferrer" onClick={closeMenu}><Play size={16} aria-hidden /> YouTube</a>
        </nav>
      </details>
    </div>
  </>;
}
