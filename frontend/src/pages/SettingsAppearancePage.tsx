import { SeasonalModePicker, ThemeModePicker } from "@/components/AppearanceSettings";
import { SectionCard } from "@/components/SectionCard";

export function SettingsAppearancePage() {
  return (
    <div className="flex w-full min-w-0 flex-col gap-6">
      <SectionCard title="Тема" hint="Выберите светлую, тёмную или системную тему. Настройка сохраняется в браузере.">
        <ThemeModePicker />
      </SectionCard>
      <SectionCard
        title="Сезонное оформление"
        hint="По умолчанию сезонное оформление включается по календарю. Его можно включить кнопкой «Зима» или выключить кнопкой «Выкл». Настройка сохраняется в браузере."
      >
        <SeasonalModePicker />
      </SectionCard>
    </div>
  );
}
