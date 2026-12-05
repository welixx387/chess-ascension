import Link from "next/link";
import { emailToken } from "@/lib/auth-flow";
import { authReady } from "@/lib/supabase";

export const metadata = { title: "Подтверждение", robots: { index: false, follow: false }, referrer: "origin" as const };

export default async function Page({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string }> }) {
  const query = await searchParams;
  const token = authReady() && emailToken(query.token_hash, query.type);
  return <section className="wrap subpage">
    {token ? <form className="panel auth-box" action="/auth/callback" method="post">
      <h1>{token.type === "recovery" ? "Восстановление пароля" : "Подтверждение почты"}</h1>
      <input type="hidden" name="token_hash" value={token.token_hash}/>
      <input type="hidden" name="type" value={token.type}/>
      <p>{token.type === "recovery" ? "Продолжи, чтобы задать новый пароль." : "Подтверди адрес, чтобы открыть личный кабинет."}</p>
      <button type="submit" className="button">{token.type === "recovery" ? "Продолжить" : "Подтвердить адрес"}</button>
    </form> : <div className="panel auth-box">
      <h1>Ссылка недействительна</h1>
      <p>Открой письмо ещё раз или запроси новую ссылку через форму входа.</p>
      <Link href="/auth?flow=invalid" className="button">К форме входа</Link>
    </div>}
  </section>;
}
