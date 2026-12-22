import { PageShell } from "@/components/PageShell";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { useEffect, useState } from "react";

import { updateNotificationSettings } from "@/features/notifications/api";
import { useAuth } from "@/auth";
import { TelegramSection } from "@/components/TelegramSection";
import { SectionCard } from "@/components/SectionCard";
import { Badge } from "@/components/ui/badge";
import { BADGE_STYLES } from "@/lib/badge-styles";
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

  const linked = user.telegram_verified && user.telegram_id != null;
  const disabled = saving || !linked;

  const save = async (checked: boolean) => {
    if (!linked) return;
    setSaving(true);
    try {
      const result = await updateNotificationSettings(checked);
      setEnabled(result.telegram_enabled);
      await refreshUser();
    } catch {

    } finally {
      setSaving(false);
    }
  };

  return (
    <PageShell>
      <TelegramSection />
      <SectionCard title="Куда доставлять" extra={
        <Badge variant="outline" className={!linked ? BADGE_STYLES.warning : undefined} role="status">
          {!linked ? "Привяжите Telegram" : saving ? <><Spinner /> Сохраняем…</> : enabled ? "Включено" : "Выключено"}
        </Badge>
      }>
        <Field orientation="horizontal" data-disabled={disabled}>
          <FieldContent>
            <FieldLabel htmlFor="telegram-notifications">Доставка в Telegram</FieldLabel>
            <FieldDescription>
              Личные уведомления и напоминания за 24, 12 и 1 час до окончания подписки.
            </FieldDescription>
          </FieldContent>
          <Switch id="telegram-notifications" checked={linked && enabled} disabled={disabled} onCheckedChange={(checked) => void save(checked)} />
        </Field>
      </SectionCard>
    </PageShell>
  );
}
