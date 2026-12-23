"use client";

import Link from "next/link";
import { ArrowRight, Clipboard, KeyRound, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { accountLogin, recoveryCode, validAccountPassword } from "@/supabase/functions/chess-accounts/rules";
import { useAuthFormReady } from "./AuthForm";

type Mode = "signin" | "signup" | "recover";
const labels = {
  signin: { title: "Вход в кабинет", button: "Войти" },
  signup: { title: "Создать аккаунт", button: "Зарегистрироваться" },
  recover: { title: "Восстановление пароля", button: "Продолжить" },
};

export default function AccountNameForm({ flow, signedInNext = "/profile" }: { flow?: string; signedInNext?: string }) {
  const ready = useAuthFormReady();
  const [mode, setMode] = useState<Mode>(flow === "signup" ? "signup" : flow === "reset" || flow === "invalid" ? "recover" : "signin");
  const [backup, setBackup] = useState<{ code: string; next: string }>();
  const [error, setError] = useState(flow === "invalid" ? "Сессия восстановления устарела. Введи резервный код ещё раз." : "");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  function switchMode(next: Mode) { setMode(next); setError(""); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const normalized = accountLogin(values.get("login"));
    if (!normalized) { setError("Логин должен содержать от 3 до 24 латинских букв, цифр, дефисов или подчёркиваний."); return; }
    const password = String(values.get("password") ?? "");
    const code = recoveryCode(values.get("code"));
    if (mode === "recover" && !code) { setError("Проверь резервный код."); return; }
    if (mode === "signup" && !validAccountPassword(password)) { setError("Введи пароль длиной от 12 символов. Слишком длинные пароли могут превышать допустимый размер."); return; }
    if (mode === "signup" && password !== values.get("repeat")) { setError("Пароли не совпадают."); return; }

    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "account_" + mode, login: normalized, ...(mode === "recover" ? { code } : { password }) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Не удалось выполнить запрос.");
      if (mode === "signup" && recoveryCode(result.backup)) {
        form.reset();
        setBackup({ code: result.backup, next: result.next === "/profile" ? signedInNext : "/auth" });
      } else if (result.next === "/profile" || result.next === "/auth?flow=password") {
        window.location.assign(result.next === "/profile" ? signedInNext : result.next);
      } else { throw new Error("Сервис аккаунтов вернул неожиданный ответ."); }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Не удалось связаться с сервером.");
    } finally { setBusy(false); }
  }

  if (backup) return <div className="panel auth-box account-form">
    <h1>Аккаунт создан</h1>
    <p>Сохрани резервный код. Он понадобится, если забудешь пароль.</p>
    <code className="backup-code">{backup.code}</code>
    <button className="button secondary" type="button" onClick={async () => {
      try { await navigator.clipboard.writeText(backup.code); setCopied(true); }
      catch { setError("Выдели и скопируй код вручную."); }
    }}><Clipboard size={17} aria-hidden/> {copied ? "Код скопирован" : "Скопировать код"}</button>
    {error && <p className="bad" role="alert">{error}</p>}
    <Link href={backup.next} className="button">{backup.next === "/auth" ? "Войти" : signedInNext === "/profile" ? "Открыть кабинет" : "Перейти к оплате"} <ArrowRight size={17} aria-hidden/></Link>
  </div>;

  return <form method="post" className="panel auth-box account-form" onSubmit={submit}>
    <h1>{labels[mode].title}</h1>
    <div className="segmented" aria-label="Режим входа">
      <button type="button" aria-pressed={mode === "signin"} disabled={busy} onClick={() => switchMode("signin")}>Вход</button>
      <button type="button" aria-pressed={mode === "signup"} disabled={busy} onClick={() => switchMode("signup")}>Регистрация</button>
    </div>
    <label className="field"><span><UserRound size={15} aria-hidden/> Логин</span>
      <input name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} minLength={3} maxLength={24} required/>
      {mode === "signup" && <small>3–24 символа. Латиница, цифры, дефис и подчёркивание.</small>}
    </label>
    {mode === "recover" ? <label className="field">Резервный код<input name="code" autoComplete="off" autoCapitalize="none" maxLength={64} required/></label> :
      <label className="field" key={mode}><span><KeyRound size={15} aria-hidden/> Пароль</span>
        <input name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={mode === "signup" ? 12 : undefined} maxLength={72} required/>
        {mode === "signup" && <small>Минимум 12 символов</small>}
      </label>}
    {mode === "signup" && <label className="field">Повтори пароль<input name="repeat" type="password" autoComplete="new-password" maxLength={72} required/></label>}
    <button type="submit" className="button" disabled={!ready || busy}>{busy ? "Подожди…" : labels[mode].button} <ArrowRight size={17} aria-hidden/></button>
    {error && <p className="bad" role="alert">{error}</p>}
    {mode === "signin" && <button className="plain highlight auth-privacy" type="button" disabled={busy} onClick={() => switchMode("recover")}>Забыл пароль?</button>}
    {mode === "signup" && <Link href="/privacy" className="auth-privacy">Как хранятся данные аккаунта</Link>}
  </form>;
}
