import { CalendarDays, Snowflake, type LucideIcon } from "lucide-react";

import { Field, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { THEME_MODE_ICONS, THEME_MODE_LABELS, THEME_MODES } from "@/lib/theme-options";
import { useSeasonal } from "@/providers/seasonal-provider";
import { useThemeMode } from "@/providers/theme-provider";

type ModeOption<T extends string> = { value: T; label: string; icon: LucideIcon };

function ModePicker<T extends string>({ value, options, onChange, label, disabled }: {
  value: T;
  options: ModeOption<T>[];
  onChange: (value: T) => void;
  label: string;
  disabled?: boolean;
}) {
  const wide = useMediaQuery("(min-width: 768px)");

  return (
    <ToggleGroup type="single" variant="outline" spacing={2} value={value} aria-label={label}
      disabled={disabled}
      orientation={wide ? "horizontal" : "vertical"}
      className="w-full flex-col items-stretch md:flex-row md:flex-wrap md:items-center"
      onValueChange={(next) => {
        const option = options.find((item) => item.value === next);
        if (option) onChange(option.value);
      }}>
      {options.map(({ value, label, icon: Icon }) => (
        <ToggleGroupItem key={value} value={value} className="w-full md:w-auto md:flex-1 md:basis-auto">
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
  return <ModePicker label="Сезонное оформление" value={mode} onChange={setMode} disabled={mode === "off"}
    options={[
      { value: "auto", label: "По календарю", icon: CalendarDays },
      { value: "winter", label: "Зима", icon: Snowflake },
    ]} />;
}

export function SeasonalModeSwitch() {
  const { mode, setMode } = useSeasonal();
  return (
    <Field orientation="horizontal">
      <FieldLabel htmlFor="seasonal-active" className="font-normal">Вкл</FieldLabel>
      <Switch id="seasonal-active" checked={mode !== "off"}
        aria-label="Включить сезонное оформление"
        onCheckedChange={(checked) => setMode(checked ? "auto" : "off")} />
    </Field>
  );
}
