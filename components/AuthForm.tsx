"use client";

import Link from "next/link";
import { ArrowRight, KeyRound, LogOut, Mail } from "lucide-react";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { EMAIL_MAX, PASSWORD_MAX, PASSWORD_MIN } from "@/lib/auth-flow";

type Mode = "signin" | "signup" | "reset" | "resend" | "password";
const words = {
  signin: { title: "Вход в кабинет", action: "Войти" },
  signup: { title: "Создать аккаунт", action: "Зарегистрироваться" },
  reset: { title: "Восстановление пароля", action: "Отправить ссылку" },
  resend: { title: "Подтверждение почты", action: "Отправить письмо ещё раз" },
  password: { title: "Новый пароль", action: "Сохранить пароль" },
};
const subscribeToHydration = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function useAuthFormReady() {
  return useSyncExternalStore(subscribeToHydration, clientReady, serverReady);
}

async function send(action: Mode | "signout", values?: { email: string; password?: string }) {
  const response = await fetch("/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...values }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Не удалось выполнить запрос.");
  return result as { message?: string; next?: string };
}

export function AuthForm({ flow, signedInNext = "/profile" }: { flow?: string; signedInNext?: string }) {
  const ready = useAuthFormReady();
  const [mode, setMode] = useState<Mode>(flow === "signup" || flow === "reset" || flow === "resend" || flow === "password" ? flow : "signin");
  const [status, setStatus] = useState("");
  const [error, setError] = useState(flow === "invalid" ? "Ссылка недействительна или устарела. Запроси новое письмо." : "");
  const [busy, setBusy] = useState(false);
  const newPassword = mode === "signup" || mode === "password";
  const askPassword = newPassword || mode === "signin";

  function switchMode(next: Mode) {
    setMode(next);
    setStatus("");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "");
    const password = askPassword ? String(data.get("password") ?? "") : undefined;
    if (newPassword && password !== data.get("repeat")) {
      setError("Пароли не совпадают.");
      return;
    }
    setBusy(true); setError(""); setStatus("");
    try {
      const result = await send(mode, { email, password });
      if (result.next) { window.location.assign(result.next === "/profile" ? signedInNext : result.next); return; }
      setStatus(result.message || "Готово.");
      form.reset();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Не удалось связаться с сервером.");
    } finally { setBusy(false); }
  }

  return <form method="post" className="panel auth-box account-form" onSubmit={submit}>
    <h1>{words[mode].title}</h1>
    {mode !== "password" && <div className="segmented" aria-label="Режим входа">
      <button type="button" aria-pressed={mode === "signin"} disabled={busy} onClick={() => switchMode("signin")}>Вход</button>
      <button type="button" aria-pressed={mode === "signup"} disabled={busy} onClick={() => switchMode("signup")}>Регистрация</button>
    </div>}
    {mode !== "password" && <label className="field"><span><Mail size={15} aria-hidden/> Email</span>
      <input name="email" type="email" autoComplete="username" maxLength={EMAIL_MAX} required />
    </label>}
    {askPassword && <label className="field" key={mode}><span><KeyRound size={15} aria-hidden/> {mode === "password" ? "Новый пароль" : "Пароль"}</span>
      <input name="password" type="password" autoComplete={newPassword ? "new-password" : "current-password"}
        minLength={newPassword ? PASSWORD_MIN : undefined} maxLength={PASSWORD_MAX} aria-describedby={newPassword ? "password-rule" : undefined} required />
      {newPassword && <small id="password-rule">От {PASSWORD_MIN} до {PASSWORD_MAX} символов</small>}
    </label>}
    {newPassword && <label className="field">Повтори пароль<input name="repeat" type="password" autoComplete="new-password" required maxLength={PASSWORD_MAX}/></label>}
    <button type="submit" className="button" disabled={!ready || busy}>{busy ? "Подожди…" : words[mode].action} <ArrowRight size={17} aria-hidden/></button>
    {error && <p className="bad" role="alert">{error}</p>}
    {status && <p className="good" role="status">{status}</p>}
    {(mode === "signin" || mode === "signup") && <div className="account-form-links">
      {mode === "signin" && <button className="plain highlight" type="button" disabled={busy} onClick={() => switchMode("reset")}>Забыл пароль?</button>}
      <button className="plain highlight" type="button" disabled={busy} onClick={() => switchMode("resend")}>Отправить подтверждение</button>
    </div>}
    {mode === "signup" && <Link href="/privacy" className="auth-privacy">Как хранятся данные аккаунта</Link>}
  </form>;
}

export function SignOut() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <div className="row">
    <button type="button" className="button secondary small" disabled={busy} onClick={async () => {
      setBusy(true); setError("");
      try { await send("signout"); window.location.assign("/"); }
      catch { setError("Не удалось выйти. Попробуй ещё раз."); setBusy(false); }
    }}><LogOut size={15} aria-hidden/> {busy ? "Выходим…" : "Выйти"}</button>
    {error && <p role="alert" className="bad">{error}</p>}
  </div>;
}
