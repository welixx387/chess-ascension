import Link from "next/link";
export default function Missing(){return <section className="wrap subpage"><div className="panel gate"><div className="kicker">404</div><h1>Страница не найдена</h1><p>Проверь адрес или выбери урок из программы.</p><Link href="/academy" className="button">Открыть академию</Link></div></section>}
