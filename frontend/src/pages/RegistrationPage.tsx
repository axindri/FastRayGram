import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

import { buildRegistrationLink, createRegistrationCode, disableRegistrationCode, extendRegistrationCode, fetchAppSettings, fetchRegistrationCodes, updateAppSettings } from "@/api";
import { CopyableInput } from "@/components/CopyableInput";
import { PaginatedList } from "@/components/PaginatedList";
import { RegistrationCodeCard } from "@/components/RegistrationCodeCard";
import { SectionCard } from "@/components/SectionCard";
import { emptyPaginated } from "@/utils/pagination";
import type { Paginated, RegistrationCode } from "@/types";

export function RegistrationPage() {
  const [validDays, setValidDays] = useState(7);
  const [maxRegistrations, setMaxRegistrations] = useState(1);
  const [validDaysError, setValidDaysError] = useState("");
  const [maxRegistrationsError, setMaxRegistrationsError] = useState("");
  const [createLoading, setCreateLoading] = useState(false);
  const [createdLink, setCreatedLink] = useState("");

  const [codes, setCodes] = useState<Paginated<RegistrationCode>>(() => emptyPaginated());
  const [codesLoading, setCodesLoading] = useState(false);
  const [actionId, setActionId] = useState<number | null>(null);
  const [telegramRegistrationEnabled, setTelegramRegistrationEnabled] = useState(true);
  const [telegramSettingsLoading, setTelegramSettingsLoading] = useState(true);
  const [telegramSettingsSaving, setTelegramSettingsSaving] = useState(false);

  const loadCodes = useCallback(
    async (page: number) => {
      setCodesLoading(true);

      try {
        setCodes(await fetchRegistrationCodes(page, codes.limit));
      } catch {
      } finally {
        setCodesLoading(false);
      }
    },
    [codes.limit],
  );

  useEffect(() => {
    void loadCodes(1);
  }, [loadCodes]);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      setTelegramSettingsLoading(true);
      try {
        const settings = await fetchAppSettings();
        if (!cancelled) {
          setTelegramRegistrationEnabled(settings.telegram_registration_enabled);
        }
      } catch {
      } finally {
        if (!cancelled) {
          setTelegramSettingsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const onTelegramRegistrationToggle = async (checked: boolean) => {
    if (checked === telegramRegistrationEnabled) {
      return;
    }

    const previous = telegramRegistrationEnabled;
    setTelegramRegistrationEnabled(checked);
    setTelegramSettingsSaving(true);

    try {
      const settings = await updateAppSettings({ telegram_registration_enabled: checked });
      setTelegramRegistrationEnabled(settings.telegram_registration_enabled);
      toast.success(settings.telegram_registration_enabled ? "Регистрация через Telegram включена" : "Регистрация через Telegram выключена");
    } catch {
      setTelegramRegistrationEnabled(previous);
    } finally {
      setTelegramSettingsSaving(false);
    }
  };

  const onCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!validDays) {
      setValidDaysError("Введите срок");
      return;
    }

    if (validDays < 1 || validDays > 365) {
      setValidDaysError("От 1 до 365 дней");
      return;
    }

    if (maxRegistrations < 0 || maxRegistrations > 10000) {
      setMaxRegistrationsError("От 0 до 10000 (0 — без лимита)");
      return;
    }

    setValidDaysError("");
    setMaxRegistrationsError("");
    setCreateLoading(true);
    setCreatedLink("");

    try {
      const code = await createRegistrationCode(validDays, maxRegistrations);
      setCreatedLink(buildRegistrationLink(code.code));
      toast.success("Код регистрации создан");
      await loadCodes(1);
    } catch {
    } finally {
      setCreateLoading(false);
    }
  };

  const onExtend = async (id: number, extendDays: number) => {
    setActionId(id);

    try {
      await extendRegistrationCode(id, extendDays);
      toast.success(`Срок действия кода продлён на ${extendDays} дн.`);
      await loadCodes(codes.page);
    } catch {
    } finally {
      setActionId(null);
    }
  };

  const onDisable = async (id: number) => {
    setActionId(id);

    try {
      await disableRegistrationCode(id);
      toast.success("Код отключён");
      await loadCodes(codes.page);
    } catch {
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-6">
          <SectionCard
            title="Регистрация через Telegram"
            hint="Если выключить, новые пользователи не смогут создать аккаунт через Mini App. Уже привязанные аккаунты смогут войти."
            extra={
              <Field orientation="horizontal" data-disabled={telegramSettingsLoading || telegramSettingsSaving}>
                <FieldLabel htmlFor="telegram-registration" className="font-normal">
                  {telegramRegistrationEnabled ? "Вкл" : "Выкл"}
                </FieldLabel>
                <Switch
                  id="telegram-registration"
                  checked={telegramRegistrationEnabled}
                  disabled={telegramSettingsLoading || telegramSettingsSaving}
                  aria-label="Регистрация через Telegram"
                  onCheckedChange={(checked) => void onTelegramRegistrationToggle(checked)}
                />
              </Field>
            }
          >
            <FieldDescription>
              Состояние сохраняется в базе и действует после перезапуска приложения.
            </FieldDescription>
          </SectionCard>

          <SectionCard title="Создать код" hint="Сгенерируйте ссылку и отправьте её новому пользователю">
            <form className="flex flex-col gap-4" onSubmit={onCreate}>
              <div className="flex flex-col gap-2">
                <Label htmlFor="valid-days">Срок действия кода, дней</Label>
                <Input id="valid-days" type="number" min={1} max={365} value={validDays} aria-invalid={Boolean(validDaysError)} onChange={(event) => setValidDays(Number(event.target.value))} />
                {validDaysError ? <p className="text-sm text-destructive">{validDaysError}</p> : null}
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="max-registrations">Макс. регистраций по коду</Label>
                <Input
                  id="max-registrations"
                  type="number"
                  min={0}
                  max={10000}
                  value={maxRegistrations}
                  aria-invalid={Boolean(maxRegistrationsError)}
                  onChange={(event) => setMaxRegistrations(Number(event.target.value))}
                />
                <p className="text-sm text-muted-foreground">0 — без ограничения</p>
                {maxRegistrationsError ? <p className="text-sm text-destructive">{maxRegistrationsError}</p> : null}
              </div>

              <Button type="submit" disabled={createLoading}>
                {createLoading ? <Loader2 className="animate-spin" /> : null}
                Создать
              </Button>
            </form>

            {createdLink ? <CopyableInput label="Ссылка для регистрации" value={createdLink} /> : null}
          </SectionCard>

          <div>
            <PaginatedList
              page={codes.page}
              pages={codes.pages}
              total={codes.total}
              loading={codesLoading}
              empty={!codes.items.length}
              emptyDescription="Кодов пока нет"
              entity="кодов"
              onPageChange={(page) => void loadCodes(page)}
            >
              {codes.items.map((item) => (
                <RegistrationCodeCard key={item.id} item={item} onExtend={onExtend} onDisable={onDisable} extendLoading={actionId === item.id} disableLoading={actionId === item.id} />
              ))}
            </PaginatedList>
          </div>
    </div>
  );
}
