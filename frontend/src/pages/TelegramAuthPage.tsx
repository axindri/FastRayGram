import { AlertCircle, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { createTelegramSession, registerTelegramUser } from "@/api";
import { useAuth } from "@/auth";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  MARK_HINT,
  MARK_MAX_LENGTH,
  TOKEN_KEY,
  USERNAME_HINT,
  USERNAME_MAX_LENGTH,
  USERNAME_PATTERN,
} from "@/constants";
import { getApiErrorMessage } from "@/utils/apiError";
import { getTelegramInitData, isTelegramMiniApp } from "@/utils/telegram";

type FieldErrors = {
  username?: string;
  mark?: string;
  token?: string;
};

function validateUsername(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Введите username";
  }
  if (trimmed.length > USERNAME_MAX_LENGTH) {
    return `Не более ${USERNAME_MAX_LENGTH} символов`;
  }
  if (!USERNAME_PATTERN.test(trimmed)) {
    return "Только латинские буквы и цифры";
  }
  return undefined;
}

function validateMark(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Укажите контакт для связи";
  }
  if (trimmed.length > MARK_MAX_LENGTH) {
    return `Не более ${MARK_MAX_LENGTH} символов`;
  }
  return undefined;
}

export function TelegramAuthPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [needsRegistration, setNeedsRegistration] = useState(false);
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [error, setError] = useState("");
  const [username, setUsername] = useState("");
  const [mark, setMark] = useState("");
  const [token, setToken] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (user) {
      navigate("/profile", { replace: true });
    }
  }, [navigate, user]);

  useEffect(() => {
    if (!isTelegramMiniApp()) {
      navigate("/login", { replace: true });
      return;
    }

    let cancelled = false;

    void (async () => {
      setLoading(true);
      setError("");
      try {
        const session = await createTelegramSession(getTelegramInitData());
        if (cancelled) {
          return;
        }
        if (session.token) {
          await login(session.token);
          navigate("/profile", { replace: true });
          return;
        }
        setNeedsRegistration(session.needs_registration);
      } catch (sessionError) {
        if (!cancelled) {
          setError(getApiErrorMessage(sessionError, "Не удалось войти через Telegram"));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [login, navigate]);

  const onRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextFieldErrors: FieldErrors = {
      username: validateUsername(username),
      mark: validateMark(mark),
    };
    setFieldErrors(nextFieldErrors);
    if (nextFieldErrors.username || nextFieldErrors.mark) {
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const nextToken = await registerTelegramUser({
        init_data: getTelegramInitData(),
        username: username.trim(),
        mark: mark.trim(),
      });
      await login(nextToken);
      navigate("/profile", { replace: true });
    } catch (registerError) {
      setError(getApiErrorMessage(registerError, "Не удалось зарегистрироваться"));
    } finally {
      setSubmitting(false);
    }
  };

  const onLink = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token.trim()) {
      setFieldErrors({ token: "Введите токен" });
      return;
    }

    setSubmitting(true);
    setError("");
    setFieldErrors({});
    try {
      localStorage.setItem(TOKEN_KEY, token.trim());
      const session = await createTelegramSession(getTelegramInitData());
      if (!session.token) {
        throw new Error("Не удалось привязать Telegram");
      }
      await login(session.token);
      navigate("/profile", { replace: true });
    } catch (linkError) {
      setError(getApiErrorMessage(linkError, "Не удалось привязать Telegram"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center px-4 pb-8 pt-16">
      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <img src="/frg_dark.png" alt="" aria-hidden className="h-12 dark:hidden" />
        <img src="/frg_light_on_dark.png" alt="" aria-hidden className="hidden h-12 dark:block" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Fast Ray Gram</h1>
        </div>
      </div>

      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Вход через Telegram</CardTitle>
          <CardDescription>Проверяем данные Mini App и открываем кабинет</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="grid min-h-[120px] place-items-center">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : needsRegistration && !showLinkForm ? (
            <form className="flex flex-col gap-4" onSubmit={onRegister}>
              <div className="flex flex-col gap-2">
                <Label htmlFor="tg-username">Username</Label>
                <Input
                  id="tg-username"
                  placeholder="Alex"
                  autoComplete="username"
                  maxLength={USERNAME_MAX_LENGTH}
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.username)}
                />
                <p className="text-xs text-muted-foreground">{USERNAME_HINT}</p>
                {fieldErrors.username ? <p className="text-sm text-destructive">{fieldErrors.username}</p> : null}
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="tg-mark">Контакт для связи</Label>
                <Input
                  id="tg-mark"
                  placeholder="@username или name@example.com"
                  maxLength={MARK_MAX_LENGTH}
                  value={mark}
                  onChange={(event) => setMark(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.mark)}
                />
                <p className="text-xs text-muted-foreground">{MARK_HINT}</p>
                {fieldErrors.mark ? <p className="text-sm text-destructive">{fieldErrors.mark}</p> : null}
              </div>
              {error ? (
                <Alert variant="destructive">
                  <AlertCircle />
                  <AlertTitle>{error}</AlertTitle>
                </Alert>
              ) : null}
              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? "Регистрация…" : "Зарегистрироваться"}
              </Button>
              <Button type="button" variant="outline" className="w-full" onClick={() => setShowLinkForm(true)}>
                Уже есть аккаунт
              </Button>
            </form>
          ) : needsRegistration && showLinkForm ? (
            <form className="flex flex-col gap-4" onSubmit={onLink}>
              <Alert>
                <AlertCircle />
                <AlertTitle>Привязка аккаунта</AlertTitle>
                <AlertDescription>Вставьте токен существующего кабинета, чтобы привязать Telegram.</AlertDescription>
              </Alert>
              <div className="flex flex-col gap-2">
                <Label htmlFor="tg-token">Токен</Label>
                <Input
                  id="tg-token"
                  type="password"
                  autoComplete="current-password"
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.token)}
                />
                {fieldErrors.token ? <p className="text-sm text-destructive">{fieldErrors.token}</p> : null}
              </div>
              {error ? (
                <Alert variant="destructive">
                  <AlertCircle />
                  <AlertTitle>{error}</AlertTitle>
                </Alert>
              ) : null}
              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? "Привязка…" : "Привязать и войти"}
              </Button>
              <Button type="button" variant="outline" className="w-full" onClick={() => setShowLinkForm(false)}>
                Назад к регистрации
              </Button>
            </form>
          ) : (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Не удалось войти через Telegram</AlertTitle>
              <AlertDescription>{error || "Попробуйте открыть Mini App ещё раз."}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <div className="mt-8">
        <ThemeToggle block />
      </div>
    </main>
  );
}
