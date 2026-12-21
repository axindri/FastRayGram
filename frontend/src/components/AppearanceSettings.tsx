import { CalendarDays, Power, Snowflake, type LucideIcon } from "lucide-react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { THEME_MODE_ICONS, THEME_MODE_LABELS, THEME_MODES } from "@/lib/theme-options";
import { useSeasonal } from "@/providers/seasonal-provider";
import { useThemeMode } from "@/providers/theme-provider";

type ModeOption<T extends string> = { value: T; label: string; icon: LucideIcon };

function ModePicker<T extends string>({ value, options, onChange, label }: {
  value: T;
  options: ModeOption<T>[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <ToggleGroup type="single" variant="outline" spacing={2} value={value} aria-label={label}
      className="w-full flex-wrap"
      onValueChange={(next) => {
        const option = options.find((item) => item.value === next);
        if (option) onChange(option.value);
      }}>
      {options.map(({ value, label, icon: Icon }) => (
        <ToggleGroupItem key={value} value={value} className="flex-1">
          <Icon /> {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export function ThemeModePicker() {
  const { mode, setMode } = useThemeMode();
  return <ModePicker label="Тема" value={mode} onChange={setMode}
    options={THEME_MODES.map((value) => ({ value, label: THEME_MODE_LABELS[value], icon: THEME_MODE_ICONS[value] }))} />;
}

export function SeasonalModePicker() {
  const { mode, setMode } = useSeasonal();
  return <ModePicker label="Сезонное оформление" value={mode} onChange={setMode}
    options={[
      { value: "auto", label: "По календарю", icon: CalendarDays },
      { value: "winter", label: "Зима", icon: Snowflake },
      { value: "off", label: "Выкл", icon: Power },
    ]} />;
}
