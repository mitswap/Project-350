"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect } from "react";
import {
  currentTheme,
  onThemeChange,
  setTheme,
  syncBrowserBar,
} from "@/lib/theme";
import { Button } from "./ui/button";

/** CSS picks the icon, so the server HTML is right for either theme. */
export function ThemeToggle() {
  useEffect(() => {
    syncBrowserBar();
    return onThemeChange(syncBrowserBar);
  }, []);

  return (
    <Button
      variant="glass"
      size="icon"
      aria-label="Switch between dark and light theme"
      onClick={() => setTheme(currentTheme() === "dark" ? "light" : "dark")}
    >
      <Sun aria-hidden className="light:hidden" />
      <Moon aria-hidden className="hidden light:block" />
    </Button>
  );
}
