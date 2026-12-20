import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { activateBanner, createBanner, deactivateBanner, fetchAdminBanner, updateBanner } from "@/api";
import { BANNER_BADGE_VARIANTS, BANNER_COLOR_OPTIONS, BANNER_STYLES } from "@/components/BannerBadge";
import { SectionCard } from "@/components/SectionCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useBanner } from "@/providers/banner-provider";
import type { AdminBanner, BannerColor } from "@/types";
const BANNER_COLOR_LABELS: Record<BannerColor, string> = {
  danger: "Красный",
  warning: "Жёлтый",
  info: "Серый",
  success: "Зелёный",
  accent: "Синий",
};

const BANNER_COLOR_DESCRIPTIONS: Record<BannerColor, string> = {
  danger: "ошибка, сервис недоступен",
  warning: "предупреждение",
  info: "обычная информация",
  success: "успех, стабильно",
  accent: "публичное уведомление",
};

function bannerColorOptionLabel(color: BannerColor) {
  return `${BANNER_COLOR_LABELS[color]} — ${BANNER_COLOR_DESCRIPTIONS[color]}`;
}

type FormState = {
  title: string;
  body: string;
  color: BannerColor;
};

const BANNER_TITLE_MAX_LENGTH = 80;
const BANNER_BODY_MAX_LENGTH = 1000;
const emptyForm: FormState = { title: "", body: "", color: "danger" };

function ColorOption({ color }: { color: BannerColor }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Badge variant={BANNER_BADGE_VARIANTS[color]} className={BANNER_STYLES[color]}>
        {BANNER_COLOR_LABELS[color]}
      </Badge>
      <span className="truncate text-sm text-foreground">— {BANNER_COLOR_DESCRIPTIONS[color]}</span>
    </span>
  );
}

function CharacterCount({ value, max }: { value: number; max: number }) {
  return (
    <span className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
      {value} / {max}
    </span>
  );
}

export function BannerPage() {
  const { refreshBanner } = useBanner();
  const [banner, setBanner] = useState<AdminBanner | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);

  const loadBanner = useCallback(async () => {
    setLoading(true);
    try {
      const current = await fetchAdminBanner();
      setBanner(current);
      setForm(current ? { title: current.title, body: current.body, color: current.color } : emptyForm);
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBanner();
  }, [loadBanner]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = form.title.trim();
    const body = form.body.trim();
    if (!title || !body) {
      toast.error("Заполните заголовок и текст");
      return;
    }

    setSaving(true);
    try {
      const saved = banner
        ? await updateBanner(banner.id, { title, body, color: form.color })
        : await createBanner({ title, body, color: form.color, is_active: true });
      setBanner(saved);
      await refreshBanner();
      toast.success(banner ? "Баннер обновлён" : "Баннер создан");
    } catch {
    } finally {
      setSaving(false);
    }
  };

  const onToggle = async (checked: boolean) => {
    if (!banner || checked === banner.is_active) {
      return;
    }

    setToggling(true);
    try {
      const next = checked ? await activateBanner(banner.id) : await deactivateBanner(banner.id);
      setBanner(next);
      await refreshBanner();
      toast.success(next.is_active ? "Баннер активирован" : "Баннер деактивирован");
    } catch {
    } finally {
      setToggling(false);
    }
  };

  return (
    <SectionCard
      title={banner ? "Редактировать баннер" : "Создать баннер"}
      extra={
        banner ? (
          <Field orientation="horizontal" data-disabled={loading || toggling}>
            <FieldLabel htmlFor="banner-active" className="font-normal">
              Вкл
            </FieldLabel>
            <Switch
              id="banner-active"
              checked={banner.is_active}
              disabled={loading || toggling}
              aria-label="Вкл"
              onCheckedChange={(checked) => void onToggle(checked)}
            />
          </Field>
        ) : null
      }
    >
      <form onSubmit={onSubmit}>
        <FieldGroup className="gap-4">
          <Field data-disabled={loading}>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="banner-title">Заголовок</FieldLabel>
              <CharacterCount value={form.title.length} max={BANNER_TITLE_MAX_LENGTH} />
            </div>
            <Input
              id="banner-title"
              value={form.title}
              maxLength={BANNER_TITLE_MAX_LENGTH}
              disabled={loading}
              onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
            />
            <FieldDescription>Не больше {BANNER_TITLE_MAX_LENGTH} символов.</FieldDescription>
          </Field>
          <Field data-disabled={loading}>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="banner-body">Текст</FieldLabel>
              <CharacterCount value={form.body.length} max={BANNER_BODY_MAX_LENGTH} />
            </div>
            <Textarea
              id="banner-body"
              value={form.body}
              maxLength={BANNER_BODY_MAX_LENGTH}
              rows={4}
              disabled={loading}
              onChange={(event) => setForm((prev) => ({ ...prev, body: event.target.value }))}
            />
            <FieldDescription>Не больше {BANNER_BODY_MAX_LENGTH} символов.</FieldDescription>
          </Field>
          <Field data-disabled={loading}>
            <FieldLabel htmlFor="banner-color">Цвет</FieldLabel>
            <Select
              value={form.color}
              onValueChange={(value) => setForm((prev) => ({ ...prev, color: value as BannerColor }))}
              disabled={loading}
            >
              <SelectTrigger id="banner-color" className="h-auto min-h-9 w-full py-1.5" aria-label="Цвет">
                <SelectValue>
                  <ColorOption color={form.color} />
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {BANNER_COLOR_OPTIONS.map((color) => (
                    <SelectItem key={color} value={color} textValue={bannerColorOptionLabel(color)}>
                      <ColorOption color={color} />
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field orientation="horizontal">
            <Button type="submit" disabled={loading || saving}>
              {saving ? <Spinner data-icon="inline-start" /> : null}
              {banner ? "Сохранить" : "Создать"}
            </Button>
          </Field>
        </FieldGroup>
      </form>
    </SectionCard>
  );
}
