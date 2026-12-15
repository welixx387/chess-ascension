"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, ChartNoAxesCombined, CircleUserRound, Swords, Crosshair } from "lucide-react";

const sections = [
  { href: "/academy", label: "Академия", Icon: BookOpen },
  { href: "/training", label: "Тренировка", Icon: Crosshair },
  { href: "/play", label: "Играть", Icon: Swords },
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
      <Link href="/profile" className="button small secondary account-link" aria-current={pathname === "/profile" || pathname === "/auth" ? "page" : undefined}>
        <CircleUserRound size={17} aria-hidden/><span>Кабинет</span>
      </Link>
    </div>
  </>;
}
