import { PageShell } from "@/components/PageShell";
import { SeasonalModePicker, ThemeModePicker } from "@/components/AppearanceSettings";
import { SectionCard } from "@/components/SectionCard";

export function SettingsAppearancePage() {
  return (
    <PageShell>
      <SectionCard title="Тема" hint="Выберите оформление интерфейса.">
        <ThemeModePicker />
      </SectionCard>
      <SectionCard
        title="Сезонное оформление"
        hint="Включите сезонные эффекты автоматически или вручную."
      >
        <SeasonalModePicker />
      </SectionCard>
    </PageShell>
  );
}
