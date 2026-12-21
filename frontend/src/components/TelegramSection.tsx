import { ChevronDown, ExternalLink, Loader2, X } from "lucide-react";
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
  const [manualOpen, setManualOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const processedCode = useRef("");
  const botUrl = config?.telegram_bot_url;

  useEffect(() => {
    const challengeCode = searchParams.get("telegram_code")?.trim() ?? "";
    if (!challengeCode || !user || user.role === "superuser" || processedCode.current === challengeCode) {
      return;
    }

    processedCode.current = challengeCode;
    const cleanParams = new URLSearchParams(searchParams);
    cleanParams.delete("telegram_code");
    setSearchParams(cleanParams, { replace: true });
    if (user.telegram_verified) {
      return;
    }

    setCode(challengeCode);
    setBusy(true);
    void linkTelegram(challengeCode)
      .then(async () => {
        setCode("");
        setManualOpen(false);
        toast.success("Telegram привязан");
        await refreshUser();
      })
      .catch(() => {
        // The shared API handler displays the error. Keep the code available for retry.
        setManualOpen(true);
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
        toast.success("Telegram привязан");
      } else {
        await unlinkTelegram();
        toast.success("Telegram отвязан");
      }
      setCode("");
      setManualOpen(false);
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
          {user.telegram_verified ? "Подключён" : busy ? "Подключаем…" : "Не подключён"}
        </Badge>
      )}
      footer={user.telegram_id ? (
        <Button variant="outline" disabled={busy} onClick={() => void submit("unlink")}>Отвязать</Button>
      ) : null}
    >
      <div className="flex flex-col gap-3">
        {user.telegram_id ? (
          <div className="space-y-1 rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
            {user.telegram_username ? (
              <p>Telegram: <span className="font-semibold text-foreground">@{user.telegram_username}</span></p>
            ) : (
              <p>Telegram ID: <span className="font-semibold text-foreground">{user.telegram_id}</span></p>
            )}
            {!user.telegram_verified ? <p>Подтвердите прежнюю привязку</p> : null}
          </div>
        ) : null}
        {!user.telegram_verified && botUrl ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Откройте бота, нажмите «Старт» и перейдите по полученной ссылке. Telegram подключится автоматически.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {busy ? (
                <Button disabled><Loader2 className="animate-spin" /> Подключаем Telegram…</Button>
              ) : (
                <Button asChild>
                  <a href={botUrl} target="_blank" rel="noopener noreferrer">Открыть Telegram-бота <ExternalLink /></a>
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                className="text-muted-foreground"
                aria-expanded={manualOpen}
                aria-controls="telegram-manual-link"
                onClick={() => setManualOpen((open) => !open)}
              >
                Ввести код вручную
                <ChevronDown className={manualOpen ? "rotate-180" : undefined} />
              </Button>
            </div>
            {manualOpen ? (
              <form
                id="telegram-manual-link"
                className="flex max-w-sm flex-col items-start gap-2 border-t pt-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void submit("link");
                }}
              >
                <Label htmlFor="telegram-code">Код привязки</Label>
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
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                      aria-label="Очистить код"
                      disabled={busy}
                      onClick={() => setCode("")}
                    >
                      <X />
                    </Button>
                  ) : null}
                </div>
                <Button type="submit" variant="outline" disabled={busy || !code.trim()}>Привязать</Button>
              </form>
            ) : null}
          </div>
        ) : null}
        {!user.telegram_verified && !botUrl && !loading ? (
          <p className="text-sm text-muted-foreground">Привязка временно недоступна.</p>
        ) : null}
      </div>
    </SectionCard>
  );
}
