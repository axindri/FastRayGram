import { ExternalLink, MessageCircle } from "lucide-react";
import { useState } from "react";

import { linkTelegram, unlinkTelegram } from "@/api";
import { useAuth } from "@/auth";
import { CardTitleWithIcon } from "@/components/CardTitleWithIcon";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAppConfig } from "@/hooks/useAppConfig";
import { getApiErrorMessage } from "@/utils/apiError";

export function TelegramSection() {
  const { user, refreshUser } = useAuth();
  const { config, loading } = useAppConfig();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const botUrl = config?.telegram_bot_url;

  if (!user || user.role === "superuser") {
    return <p className="text-sm text-muted-foreground">Привязка доступна только для личных профилей.</p>;
  }

  const submit = async (action: "link" | "unlink") => {
    setBusy(true);
    setError("");
    try {
      if (action === "link") {
        await linkTelegram(code.trim());
      } else {
        await unlinkTelegram();
      }
      setCode("");
      await refreshUser();
    } catch (err) {
      setError(getApiErrorMessage(err, "Не удалось обновить привязку."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard title={<CardTitleWithIcon icon={MessageCircle}>Telegram</CardTitleWithIcon>}>
      <div className="flex flex-col gap-4">
        {user.telegram_id ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm" role="status">
              {user.telegram_verified ? "Telegram подключён" : "Подтвердите прежнюю привязку"}
              {user.telegram_username ? ` · @${user.telegram_username}` : ""}
            </span>
            <Button variant="outline" disabled={busy} onClick={() => void submit("unlink")}>Отвязать</Button>
          </div>
        ) : null}
        {!user.telegram_verified && botUrl ? (
          <form
            className="flex max-w-lg flex-col items-start gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submit("link");
            }}
          >
            <Button variant="outline" asChild>
              <a href={botUrl} target="_blank" rel="noopener noreferrer">Открыть Telegram-бота <ExternalLink /></a>
            </Button>
            <Label htmlFor="telegram-code">Вставьте сюда сообщение, полученное от Telegram-бота.</Label>
            <Textarea
              id="telegram-code"
              autoComplete="off"
              spellCheck={false}
              maxLength={512}
              value={code}
              disabled={busy}
              onChange={(event) => {
                setCode(event.target.value);
                setError("");
              }}
            />
            <Button type="submit" disabled={busy || !code.trim()}>Привязать</Button>
          </form>
        ) : null}
        {!user.telegram_verified && !botUrl && !loading ? (
          <p className="text-sm text-muted-foreground">Привязка временно недоступна.</p>
        ) : null}
        {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
      </div>
    </SectionCard>
  );
}
