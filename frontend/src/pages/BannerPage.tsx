import { CountedField } from "@/components/CountedField";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { activateBanner, createBanner, deactivateBanner, fetchAdminBanner, updateBanner } from "@/features/system/api";
import { BannerBadge, BANNER_COLOR_OPTIONS } from "@/components/BannerBadge";
import { Separator } from "@/components/ui/separator";
import { SectionCard } from "@/components/SectionCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { BANNER_DURATION_MS } from "@/constants";
import { BADGE_STYLES } from "@/lib/badge-styles";
import { useBanner } from "@/providers/banner-provider";
import { BannerColor } from "@/enums";
import type { AdminBanner } from "@/types";
const BANNER_COLOR_LABELS: Record<BannerColor, string> = {
  [BannerColor.Danger]: "ошибка",
  [BannerColor.Warning]: "предупреждение",
  [BannerColor.Info]: "обычное",
  [BannerColor.Accent]: "публичное",
};

function bannerColorOptionLabel(color: BannerColor) {
  const durationMs = BANNER_DURATION_MS[color];
  if (!Number.isFinite(durationMs)) {
    return BANNER_COLOR_LABELS[color];
  }

  return `${BANNER_COLOR_LABELS[color]} (${durationMs / 1000} сек)`;
}

type FormState = {
  title: string;
  body: string;
  color: BannerColor;
};

const BANNER_TITLE_MAX_LENGTH = 80;
const BANNER_BODY_MAX_LENGTH = 1000;
const emptyForm: FormState = { title: "", body: "", color: BannerColor.Danger };

const BANNER_COLOR_BADGE_STYLES: Record<BannerColor, string> = {
  [BannerColor.Danger]: BADGE_STYLES.error,
  [BannerColor.Warning]: BADGE_STYLES.warning,
  [BannerColor.Info]: BADGE_STYLES.muted,
  [BannerColor.Accent]: BADGE_STYLES.info,
};

function ColorOption({ color }: { color: BannerColor }) {
  return (
    <Badge variant="outline" className={BANNER_COLOR_BADGE_STYLES[color]}>
      {bannerColorOptionLabel(color)}
    </Badge>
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
      footer={<Button type="submit" form="banner-form" disabled={loading || saving}>
        {saving ? <Spinner data-icon="inline-start" /> : null}
        {banner ? "Сохранить" : "Создать"}
      </Button>}
    >
      <form id="banner-form" onSubmit={onSubmit}>
        <FieldGroup className="gap-4">
          <CountedField id="banner-title" label="Заголовок" value={form.title} maxLength={BANNER_TITLE_MAX_LENGTH} disabled={loading}
            onChange={(title) => setForm((prev) => ({ ...prev, title }))} />
          <CountedField id="banner-body" label="Текст" value={form.body} maxLength={BANNER_BODY_MAX_LENGTH} disabled={loading} multiline
            onChange={(body) => setForm((prev) => ({ ...prev, body }))} />
          <Field data-disabled={loading}>
            <FieldLabel htmlFor="banner-color">Важность</FieldLabel>
            <Select
              value={form.color}
              onValueChange={(value) => setForm((prev) => ({ ...prev, color: value as BannerColor }))}
              disabled={loading}
            >
              <SelectTrigger id="banner-color" className="w-full" aria-label="Важность">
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
        </FieldGroup>
      </form>
      {form.title.trim() || form.body.trim() ? (
        <>
          <Separator />
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">Предпросмотр</p>
            <BannerBadge title={form.title} body={form.body} color={form.color} />
          </div>
        </>
      ) : null}
    </SectionCard>
  );
}
