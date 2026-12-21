import type { ReactNode } from "react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";

import { THEME_STORAGE_KEY, type ThemeMode } from "@/constants";
import { isThemeMode } from "@/lib/theme-options";

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider attribute="class" storageKey={THEME_STORAGE_KEY} defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  );
}

export function useThemeMode() {
  const { theme, setTheme } = useTheme();
  const mode: ThemeMode = theme && isThemeMode(theme) ? theme : "system";
  return { mode, setMode: setTheme };
}
