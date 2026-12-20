import { AlertCircle, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { createTelegramSession } from "@/api";
import { useAuth } from "@/auth";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getApiErrorMessage } from "@/utils/apiError";
import { getTelegramInitData, isTelegramMiniApp } from "@/utils/telegram";

export function TelegramAuthPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [needsCabinetLink, setNeedsCabinetLink] = useState(false);
  const [error, setError] = useState("");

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
        setNeedsCabinetLink(session.needs_cabinet_link);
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
          ) : needsCabinetLink ? (
            <Alert>
              <AlertCircle />
              <AlertTitle>Сначала привяжите Telegram ID</AlertTitle>
              <AlertDescription>
                Этот Telegram ещё не найден в кабинете. Войдите в веб-кабинет, откройте Настройки → Telegram и сохраните
                числовой ID. После этого снова откройте бота.
              </AlertDescription>
            </Alert>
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
