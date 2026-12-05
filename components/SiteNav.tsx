"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, ChartNoAxesCombined, CircleUserRound, Crosshair, Play } from "lucide-react";
import { YOUTUBE_CHANNEL } from "@/lib/brand";

const sections = [
  { href: "/academy", label: "Академия", Icon: BookOpen },
  { href: "/training", label: "Тренировка", Icon: Crosshair },
  { href: "/analysis", label: "Анализ", Icon: ChartNoAxesCombined },
] as const;

export default function SiteNav() {
  const pathname = usePathname();
  return <>
    <nav className="main-nav" aria-label="Разделы сайта">
      {sections.map(({ href, label, Icon }) => <Link
        href={href}
        key={href}
        aria-current={pathname === href || pathname.startsWith(href + "/") ? "page" : undefined}
      >
        <Icon size={17} aria-hidden/><span>{label}</span>
      </Link>)}
    </nav>
    <div className="header-actions">
      <a href={YOUTUBE_CHANNEL} className="header-youtube" target="_blank" rel="noreferrer" aria-label="Канал Chess Ascension на YouTube">
        <Play size={14} fill="currentColor" aria-hidden/><span>YouTube</span>
      </a>
      <Link href="/profile" className="button small secondary account-link" aria-current={pathname === "/profile" || pathname === "/auth" ? "page" : undefined}>
        <CircleUserRound size={17} aria-hidden/><span>Кабинет</span>
      </Link>
    </div>
  </>;
}
