import { useState, type FormEvent } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { linkTelegramById } from "@/api";
import { useAuth } from "@/auth";
import { SectionCard } from "@/components/SectionCard";
import { getApiErrorMessage } from "@/utils/apiError";

const TELEGRAM_ID_PATTERN = /^[1-9]\d{0,15}$/;

function validateTelegramId(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Введите Telegram ID";
  }
  if (!TELEGRAM_ID_PATTERN.test(trimmed)) {
    return "Нужен числовой Telegram ID";
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return "Нужен числовой Telegram ID";
  }
  return undefined;
}

export function SettingsTelegramPage() {
  const { user, refreshUser } = useAuth();
  const [telegramId, setTelegramId] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const linked = Boolean(user?.telegram_id);
  const isSuperuser = user?.role === "superuser";

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextFieldError = validateTelegramId(telegramId);
    setFieldError(nextFieldError ?? "");
    if (nextFieldError) {
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await linkTelegramById(Number(telegramId.trim()));
      await refreshUser();
      setTelegramId("");
    } catch (linkError) {
      setError(getApiErrorMessage(linkError, "Не удалось привязать Telegram"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-6">
      <SectionCard
        title="Telegram"
        hint="Сохраните числовой Telegram ID здесь. Затем откройте бота: Mini App сверит initData с этим ID и выдаст сессию."
      >
        <div className="flex flex-col gap-4">
          <Alert>
            <AlertTitle>{linked ? "Привязан" : "Не привязан"}</AlertTitle>
            <AlertDescription>
              {linked
                ? `Telegram ID: ${user?.telegram_id}${user?.telegram_username ? ` · @${user.telegram_username}` : ""}`
                : "К этому профилю Telegram ещё не привязан."}
            </AlertDescription>
          </Alert>

          {isSuperuser ? (
            <p className="text-sm text-muted-foreground">Суперпользователь не может привязать Telegram.</p>
          ) : linked ? null : (
            <form className="flex max-w-md flex-col gap-4" onSubmit={onSubmit}>
              <div className="flex flex-col gap-2">
                <Label htmlFor="telegram-id">Telegram ID</Label>
                <Input
                  id="telegram-id"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="123456789"
                  value={telegramId}
                  onChange={(event) => setTelegramId(event.target.value)}
                  aria-invalid={Boolean(fieldError)}
                />
                <p className="text-xs text-muted-foreground">Числовой ID из Telegram, без @username.</p>
                {fieldError ? <p className="text-sm text-destructive">{fieldError}</p> : null}
              </div>
              {error ? (
                <Alert variant="destructive">
                  <AlertTitle>{error}</AlertTitle>
                </Alert>
              ) : null}
              <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
                {submitting ? "Привязка…" : "Привязать"}
              </Button>
            </form>
          )}
        </div>
      </SectionCard>
    </div>
  );
}
