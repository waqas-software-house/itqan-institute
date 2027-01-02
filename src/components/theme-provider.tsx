"use client";

import { useEffect } from "react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";

type ThemeProviderProps = React.ComponentProps<typeof NextThemesProvider>;

function ThemeDomSync() {
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    // Migrate legacy "green" theme users to the new crisp Light theme
    if (theme === "green" || (theme && theme !== "light" && theme !== "dark")) {
      setTheme("light");
      try {
        window.localStorage.setItem("theme", "light");
      } catch {
        // Ignore storage errors
      }
      return;
    }

    const isDark = theme === "dark";
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  }, [theme, setTheme]);

  return null;
}

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider {...props}>
      <ThemeDomSync />
      {children}
    </NextThemesProvider>
  );
}
