import { ExternalLink, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { linkTelegram, unlinkTelegram } from "@/api";
import { useAuth } from "@/auth";
import { SectionCard } from "@/components/SectionCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppConfig } from "@/hooks/useAppConfig";
import { BADGE_STYLES } from "@/lib/badge-styles";

export function TelegramSection() {
  const { user, refreshUser } = useAuth();
  const { config, loading } = useAppConfig();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const processedCode = useRef("");
  const botUrl = config?.telegram_bot_url;

  useEffect(() => {
    const challengeCode = searchParams.get("telegram_code")?.trim() ?? "";
    if (!challengeCode || !user || user.role === "superuser" || user.telegram_verified || processedCode.current === challengeCode) {
      return;
    }

    processedCode.current = challengeCode;
    setCode(challengeCode);
    const cleanParams = new URLSearchParams(searchParams);
    cleanParams.delete("telegram_code");
    setSearchParams(cleanParams, { replace: true });
    setBusy(true);
    void linkTelegram(challengeCode)
      .then(async () => {
        setCode("");
        toast.success("Telegram привязан");
        await refreshUser();
      })
      .catch(() => {
        // The shared API handler displays the error and the code stays in the field for retry.
      })
      .finally(() => setBusy(false));
  }, [refreshUser, searchParams, setSearchParams, user]);

  if (!user || user.role === "superuser") {
    return <p className="text-sm text-muted-foreground">Привязка доступна только для личных профилей.</p>;
  }

  const submit = async (action: "link" | "unlink") => {
    setBusy(true);
    try {
      if (action === "link") {
        await linkTelegram(code.trim());
      } else {
        await unlinkTelegram();
      }
      setCode("");
      await refreshUser();
    } catch {
      // The shared API handler displays the error.
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard
      title="Привязка Telegram"
      extra={(
        <Badge variant="outline" className={user.telegram_verified ? BADGE_STYLES.success : BADGE_STYLES.muted}>
          {user.telegram_verified ? "Подключён" : "Не подключён"}
        </Badge>
      )}
      footer={user.telegram_id ? (
        <Button variant="outline" disabled={busy} onClick={() => void submit("unlink")}>Отвязать</Button>
      ) : null}
    >
      <div className="flex flex-col gap-4">
        {user.telegram_id ? (
          <div className="flex flex-col gap-2 text-sm text-muted-foreground">
            {user.telegram_username ? (
              <p>Telegram: <span className="font-semibold text-foreground">@{user.telegram_username}</span></p>
            ) : (
              <p>Telegram ID: <span className="font-semibold text-foreground">{user.telegram_id}</span></p>
            )}
            {!user.telegram_verified ? <p>Подтвердите прежнюю привязку</p> : null}
          </div>
        ) : null}
        {!user.telegram_verified && botUrl ? (
          <form
            className="flex max-w-sm flex-col items-start gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submit("link");
            }}
          >
            <Button variant="outline" asChild>
              <a href={botUrl} target="_blank" rel="noopener noreferrer">Открыть Telegram-бота <ExternalLink /></a>
            </Button>
            <Label htmlFor="telegram-code">Вставьте сюда сообщение, полученное от Telegram-бота.</Label>
            <div className="relative w-full">
              <Input
                id="telegram-code"
                className="h-9 pr-10"
                autoComplete="off"
                maxLength={512}
                value={code}
                disabled={busy}
                onChange={(event) => setCode(event.target.value)}
              />
              {code ? (
                <button
                  type="button"
                  className="absolute right-1 top-1 inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
                  aria-label="Очистить код"
                  disabled={busy}
                  onClick={() => setCode("")}
                >
                  <X className="size-4" />
                </button>
              ) : null}
            </div>
            <Button type="submit" disabled={busy || !code.trim()}>Привязать</Button>
          </form>
        ) : null}
        {!user.telegram_verified && !botUrl && !loading ? (
          <p className="text-sm text-muted-foreground">Привязка временно недоступна.</p>
        ) : null}
      </div>
    </SectionCard>
  );
}
