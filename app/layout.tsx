import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import "@fontsource-variable/onest";
import "@fontsource-variable/playfair-display";
import "./globals.css";
import "./glass.css";
import "./studio.css";
import "./board.css";
import "./account.css";
import "@fontsource-variable/playfair-display/wght-italic.css";
import "./noir.css";
import "./wallet.css";
import "./visuals.css";
import "./session.css";
import "./move-quality.css";
import {Symbols} from "@/components/Diagrams";
import {SitePresence} from "@/components/Online";
import {presenceConfig} from "@/lib/supabase-env";
import Motion from "@/components/Motion";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_ORIGIN || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : "http://localhost:3000")),
  title: { default: "Chess Ascension — шахматная академия", template: "%s · Chess Ascension" },
  description: "Шахматная академия. Интерактивные уроки, тактика, анализ профилей Chess.com и Lichess и разбор партий со Stockfish.",
  icons: { icon: "/brand-logo.webp" },
  openGraph: {
    title: "Chess Ascension",
    description: "Курс с интерактивной доской, тактикой и анализом партий.",
    locale: "ru_RU",
    type: "website",
    images: [{ url: "/hero-stage.jpg", alt: "Chess Ascension" }],
  },
};

function Brand() {
  return <Link className="brand" href="/" aria-label="Chess Ascension — главная">
    <span className="brand-mark" aria-hidden>
      <img src="/brand-logo.webp" alt="" width={1200} height={1200}/>
    </span>
    <span className="brand-wordmark">Chess<b>ASCENSION</b></span>
  </Link>;
}

export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="ru"><body>
    <a className="skip-link" href="#main">К содержанию</a>
    <header className="site-header">
      <div className="wrap header-inner"><Brand/><SiteNav/></div>
    </header>
    <Symbols/><Motion/><main id="main"><SitePresence config={presenceConfig()}>{children}</SitePresence></main>
    <footer className="site-footer">
      <div className="wrap footer-inner">
        <div className="footer-brand"><Brand/><p>Интерактивная шахматная академия</p></div>
        <nav aria-label="Информация о сайте">
          <Link href="/pricing">Тарифы</Link>
          <Link href="/legal">Условия и лицензии</Link>
          <Link href="/privacy">Конфиденциальность</Link>
        </nav>
      </div>
    </footer>
  </body></html>;
}
