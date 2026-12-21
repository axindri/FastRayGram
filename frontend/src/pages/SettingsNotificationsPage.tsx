import { Info } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageShell } from "@/components/PageShell";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { useEffect, useState } from "react";

import { updateNotificationSettings } from "@/features/notifications/api";
import { useAuth } from "@/auth";
import { TelegramSection } from "@/components/TelegramSection";
import { SectionCard } from "@/components/SectionCard";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

export function SettingsNotificationsPage() {
  const { user, refreshUser } = useAuth();
  const [enabled, setEnabled] = useState(user?.telegram_notifications_enabled ?? true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEnabled(user?.telegram_notifications_enabled ?? true);
  }, [user?.id, user?.telegram_notifications_enabled]);

  if (!user || user.role === "superuser") {
    return <p className="text-sm text-muted-foreground">Настройки уведомлений доступны для личных профилей.</p>;
  }

  const save = async (checked: boolean) => {
    setSaving(true);
    try {
      const result = await updateNotificationSettings(checked);
      setEnabled(result.telegram_enabled);
      await refreshUser();
    } catch {
      // API errors are shown by the shared request handler.
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageShell>
      <TelegramSection />
      <SectionCard title="Куда доставлять" extra={<Badge variant="outline" role="status">{saving ? <><Spinner /> Сохраняем…</> : enabled ? "Включено" : "Выключено"}</Badge>}>
        <Field orientation="horizontal" data-disabled={saving}>
          <FieldContent>
            <FieldLabel htmlFor="telegram-notifications">Доставка в Telegram</FieldLabel>
            <FieldDescription>
              Личные уведомления и напоминания за 24, 12 и 1 час до окончания подписки.
            </FieldDescription>
          </FieldContent>
          <Switch id="telegram-notifications" checked={enabled} disabled={saving} onCheckedChange={(checked) => void save(checked)} />
        </Field>
        {enabled && !user.telegram_verified ? (
          <Alert>
            <Info />
            <AlertDescription>Новые уведомления будут приходить после привязки Telegram.</AlertDescription>
          </Alert>
        ) : null}
      </SectionCard>
    </PageShell>
  );
}
