import { ExternalLink, MessageCircle } from "lucide-react";
import { useState } from "react";

import { linkTelegram, unlinkTelegram } from "@/api";
import { useAuth } from "@/auth";
import { CardTitleWithIcon } from "@/components/CardTitleWithIcon";
import { SectionCard } from "@/components/SectionCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAppConfig } from "@/hooks/useAppConfig";
import { BADGE_STYLES } from "@/lib/badge-styles";

export function TelegramSection() {
  const { user, refreshUser } = useAuth();
  const { config, loading } = useAppConfig();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const botUrl = config?.telegram_bot_url;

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
      title={<CardTitleWithIcon icon={MessageCircle}>Привязка Telegram</CardTitleWithIcon>}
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
              onChange={(event) => setCode(event.target.value)}
            />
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
