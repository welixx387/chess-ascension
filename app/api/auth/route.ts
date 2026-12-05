import type { AuthError } from "@supabase/supabase-js";
import { authOrigin, authRequest } from "@/lib/auth-flow";
import { authReady, serverAuth } from "@/lib/supabase";
import { body, json, sameOrigin } from "@/lib/http";
import { accountClientHash, accountGateway, chessAccountsReady } from "@/lib/account-gateway";
import { accountAddress, recoveryCode, validAccountPassword } from "@/supabase/functions/chess-accounts/rules";

function authFailure(error: AuthError, message: string, status = 400) {
  if (error.status === 429) return json({ error: "Слишком много попыток. Попробуй позже." }, 429);
  if (!error.status || error.status >= 500) return json({ error: "Сервис аккаунтов временно недоступен. Попробуй позже." }, 503);
  return json({ error: message }, status);
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Недопустимый источник запроса." }, 403);
  if (!authReady()) return json({ error: "Аккаунты пока не подключены." }, 503);

  let input;
  try { input = authRequest.parse(await body(req, 4000)); }
  catch { return json({ error: "Проверь данные формы. Новый пароль должен содержать минимум 12 символов." }, 400); }

  const db = await serverAuth();

  if (input.action === "account_signin" || input.action === "account_signup" || input.action === "account_recover") {
    if (!chessAccountsReady()) return json({ error: "Вход по логину пока недоступен." }, 503);
    if (input.action === "account_signin") {
      const { error } = await db.auth.signInWithPassword({ email: accountAddress(input.login), password: input.password });
      return error ? authFailure(error, "Проверь логин и пароль.", 401) : json({ next: "/profile" });
    }

    const client = accountClientHash(req);
    if (input.action === "account_signup") {
      const { status, result } = await accountGateway({
        action: "signup", login: input.login, password: input.password, client,
      });
      if (status === 409) return json({ error: "Этот логин уже занят." }, 409);
      if (status === 429) return json({ error: "Слишком много попыток. Попробуй позже." }, 429);
      if (status !== 200 || !result.backup || !recoveryCode(result.backup)) {
        return json({ error: "Не удалось создать аккаунт. Попробуй позже." }, 503);
      }
      const { error } = await db.auth.signInWithPassword({ email: accountAddress(input.login), password: input.password });
      return json({ backup: result.backup, next: error ? "/auth" : "/profile" });
    }

    const { status, result } = await accountGateway({ action: "recover", login: input.login, code: input.code, client });
    if (status === 401) return json({ error: "Проверь логин и резервный код." }, 401);
    if (status === 429) return json({ error: "Слишком много попыток. Попробуй позже." }, 429);
    if (status !== 200 || !result.token) return json({ error: "Сервис восстановления временно недоступен." }, 503);
    const { error } = await db.auth.verifyOtp({ token_hash: result.token, type: "recovery" });
    return error ? authFailure(error, "Не удалось открыть восстановление. Повтори попытку.") : json({ next: "/auth?flow=password" });
  }

  if (input.action === "signout") {
    const { error } = await db.auth.signOut({ scope: "local" });
    return error ? authFailure(error, "Не удалось выйти. Попробуй ещё раз.") : json({ next: "/" });
  }
  if (input.action === "password") {
    const { data: { user } } = await db.auth.getUser();
    if (!user) return json({ error: "Сначала пройди восстановление аккаунта." }, 401);
    if (user.app_metadata.chess_login && !validAccountPassword(input.password)) {
      return json({ error: "Пароль должен содержать минимум 12 символов и занимать до 72 байт." }, 400);
    }
    const { error } = await db.auth.updateUser({ password: input.password });
    return error ? authFailure(error, "Не удалось изменить пароль. Проверь требования к паролю.") : json({ next: "/profile" });
  }

  if (chessAccountsReady()) return json({ error: "Введи логин Chess Ascension." }, 400);
  const callback = authOrigin(req.url) + "/auth/callback";
  if (input.action === "reset") {
    const { error } = await db.auth.resetPasswordForEmail(input.email, { redirectTo: callback + "?flow=recovery" });
    if (error && error.code !== "user_not_found") return authFailure(error, "Не удалось запросить восстановление.");
    return json({ message: "Если адрес зарегистрирован, письмо для восстановления будет отправлено." });
  }
  if (input.action === "resend") {
    const { error } = await db.auth.resend({ type: "signup", email: input.email, options: { emailRedirectTo: callback } });
    if (error && error.code !== "user_not_found") return authFailure(error, "Не удалось отправить письмо подтверждения. Попробуй позже.");
    return json({ message: "Если адрес ещё ждёт подтверждения, проверь входящие и папку «Спам»." });
  }
  if (input.action === "signup") {
    const { data, error } = await db.auth.signUp({ email: input.email, password: input.password, options: { emailRedirectTo: callback } });
    if (error && error.code !== "user_already_exists" && error.code !== "email_exists") {
      return authFailure(error, "Не удалось создать аккаунт. Проверь адрес и требования к паролю.");
    }
    if (data?.session) return json({ next: "/profile" });
    return json({ message: "Проверь почту и подтверди адрес, чтобы войти." });
  }
  const { error } = await db.auth.signInWithPassword({ email: input.email, password: input.password });
  return error ? authFailure(error, "Проверь адрес, пароль и подтверждение почты.", 401) : json({ next: "/profile" });
}
