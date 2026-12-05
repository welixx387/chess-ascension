import type { AuthError } from "@supabase/supabase-js";
import { authOrigin, authRequest } from "@/lib/auth-flow";
import { authReady, serverAuth } from "@/lib/supabase";
import { body, json, sameOrigin } from "@/lib/http";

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
  catch { return json({ error: "Проверь данные формы. Новый пароль должен быть от 12 до 128 символов." }, 400); }

  const db = await serverAuth();
  const callback = authOrigin(req.url) + "/auth/callback";

  if (input.action === "signout") {
    const { error } = await db.auth.signOut({ scope: "local" });
    return error ? authFailure(error, "Не удалось выйти. Попробуй ещё раз.") : json({ next: "/" });
  }
  if (input.action === "password") {
    const { data: { user } } = await db.auth.getUser();
    if (!user) return json({ error: "Открой действующую ссылку восстановления." }, 401);
    const { error } = await db.auth.updateUser({ password: input.password });
    return error ? authFailure(error, "Не удалось изменить пароль. Проверь требования к паролю.") : json({ next: "/profile" });
  }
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
