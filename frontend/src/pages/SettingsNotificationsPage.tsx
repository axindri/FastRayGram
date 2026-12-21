import { useEffect, useState } from "react";

import { updateNotificationSettings } from "@/api";
import { useAuth } from "@/auth";
import { TelegramSection } from "@/components/TelegramSection";
import { SectionCard } from "@/components/SectionCard";
import { Label } from "@/components/ui/label";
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
    <>
      <SectionCard title="Куда доставлять">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <Label htmlFor="telegram-notifications">Доставка в Telegram</Label>
              <p className="text-sm text-muted-foreground">Личные сообщения и напоминания за 24, 12 и 1 час до окончания подписки.</p>
            </div>
            <Switch id="telegram-notifications" checked={enabled} disabled={saving} onCheckedChange={(checked) => void save(checked)} />
          </div>
          {!user.telegram_verified ? (
            <p className="text-sm text-muted-foreground">
              Привяжите Telegram ниже, чтобы получать уведомления.
            </p>
          ) : null}
        </div>
      </SectionCard>
      <TelegramSection />
    </>
  );
}
