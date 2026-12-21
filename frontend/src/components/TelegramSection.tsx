import { AlertDialog } from "@/components/ui/alert-dialog";
import { ConfirmationContent } from "@/components/ConfirmationContent";
import { Item, ItemMedia, ItemContent, ItemTitle, ItemDescription, ItemActions } from "@/components/ui/item";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import { InputGroup, InputGroupInput, InputGroupAddon, InputGroupButton } from "@/components/ui/input-group";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { ChevronDown, ExternalLink, X, MessageCircle, Info } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { linkTelegram, unlinkTelegram } from "@/features/security/api";
import { useAuth } from "@/auth";
import { SectionCard } from "@/components/SectionCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAppConfig } from "@/hooks/useAppConfig";
import { BADGE_STYLES } from "@/lib/badge-styles";

export function TelegramSection() {
  const { user, refreshUser } = useAuth();
  const { config, loading } = useAppConfig();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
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

  const canLink = !user.telegram_verified && Boolean(botUrl);

  return (
    <>
    <Collapsible open={manualOpen} onOpenChange={setManualOpen}>
      <SectionCard
        title="Привязка Telegram"
        hint={canLink ? "Откройте бота, нажмите «Старт» и перейдите по полученной ссылке." : undefined}
        extra={!user.telegram_id ? (
          <Badge variant="outline" className={user.telegram_verified ? BADGE_STYLES.success : BADGE_STYLES.muted}>
            {user.telegram_verified ? "Подключён" : busy ? "Подключаем…" : "Не подключён"}
          </Badge>
        ) : undefined}
        footer={canLink || user.telegram_id ? (
          <>
            {canLink ? (
              <>
                {manualOpen ? (
                  <Button type="submit" form="telegram-manual-link" disabled={busy || !code.trim()}>
                    {busy ? <Spinner data-icon="inline-start" /> : null}
                    Привязать
                  </Button>
                ) : busy ? (
                  <Button disabled><Spinner data-icon="inline-start" /> Подключаем Telegram…</Button>
                ) : (
                  <Button asChild>
                    <a href={botUrl} target="_blank" rel="noopener noreferrer">
                      Открыть Telegram-бота <ExternalLink data-icon="inline-end" />
                    </a>
                  </Button>
                )}
                {manualOpen && !busy ? (
                  <Button variant="outline" asChild>
                    <a href={botUrl} target="_blank" rel="noopener noreferrer">
                      Открыть бота <ExternalLink data-icon="inline-end" />
                    </a>
                  </Button>
                ) : null}
                <CollapsibleTrigger asChild>
                  <Button type="button" variant="ghost" disabled={busy}>
                    {manualOpen ? "Скрыть код" : "Ввести код вручную"}
                    <ChevronDown data-icon="inline-end" className={cn(manualOpen && "rotate-180")} />
                  </Button>
                </CollapsibleTrigger>
              </>
            ) : null}
            {user.telegram_id ? (
              <Button variant="outline" disabled={busy} onClick={() => setConfirmUnlink(true)}>Отвязать</Button>
            ) : null}
          </>
        ) : null}
      >
        {user.telegram_id || (canLink && manualOpen) || (!user.telegram_verified && !botUrl && !loading) ? (
          <>
            {user.telegram_id ? (
              <Item variant="outline" size="sm" className="flex-nowrap">
                <ItemMedia variant="icon" className="hidden sm:flex"><MessageCircle /></ItemMedia>
                <ItemContent className="min-w-0">
                  <ItemTitle className="min-w-0 max-w-full"><span className="min-w-0 wrap-break-word">{user.telegram_username ? `Telegram: @${user.telegram_username}` : `Telegram ID: ${user.telegram_id}`}</span></ItemTitle>
                  {!user.telegram_verified ? <ItemDescription>Подтвердите прежнюю привязку</ItemDescription> : null}
                </ItemContent>
                <ItemActions>
                  <Badge variant="outline" className={user.telegram_verified ? BADGE_STYLES.success : BADGE_STYLES.muted}>
                    {user.telegram_verified ? "Подключён" : busy ? "Подключаем…" : "Не подключён"}
                  </Badge>
                </ItemActions>
              </Item>
            ) : null}
            {canLink ? (
              <CollapsibleContent>
                <form id="telegram-manual-link" className="max-w-sm" onSubmit={(event) => {
                  event.preventDefault();
                  void submit("link");
                }}>
                  <FieldGroup>
                    <Field data-disabled={busy}>
                      <FieldLabel htmlFor="telegram-code">Код привязки</FieldLabel>
                      <InputGroup>
                        <InputGroupInput
                          id="telegram-code"
                          name="telegram-code"
                          spellCheck={false}
                          autoComplete="off"
                          maxLength={512}
                          value={code}
                          disabled={busy}
                          onChange={(event) => setCode(event.target.value)}
                        />
                        {code ? (
                          <InputGroupAddon align="inline-end">
                            <InputGroupButton size="icon-xs" aria-label="Очистить код" disabled={busy} onClick={() => setCode("")}>
                              <X />
                            </InputGroupButton>
                          </InputGroupAddon>
                        ) : null}
                      </InputGroup>
                    </Field>
                  </FieldGroup>
                </form>
              </CollapsibleContent>
            ) : null}
            {!user.telegram_verified && !botUrl && !loading ? (
              <Alert><Info /><AlertDescription>Привязка временно недоступна.</AlertDescription></Alert>
            ) : null}
          </>
        ) : null}
      </SectionCard>
    </Collapsible>
    <AlertDialog open={confirmUnlink} onOpenChange={setConfirmUnlink}>
      <ConfirmationContent title="Отвязать Telegram?" description="Уведомления в Telegram перестанут приходить до новой привязки."
        confirmLabel="Отвязать" cancelLabel="Отмена" onConfirm={() => void submit("unlink")} />
    </AlertDialog>
    </>
  );
}
