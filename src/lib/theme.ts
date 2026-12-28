export const THEMES = ["dark", "light"] as const;
export type Theme = (typeof THEMES)[number];

const STORAGE_KEY = "theme";

/**
 * Runs in <head> before the first paint: restores the saved theme, and marks
 * weak devices so that CSS can drop the blur.
 */
export const BOOT_SCRIPT = `(function(){var d=document.documentElement;try{if(localStorage.getItem("${STORAGE_KEY}")==="light")d.dataset.theme="light"}catch(e){}var n=navigator;if((n.deviceMemory&&n.deviceMemory<4)||(n.hardwareConcurrency&&n.hardwareConcurrency<4)||(n.connection&&n.connection.saveData))d.dataset.power="low"})()`;

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be blocked. The theme then lasts until the page closes.
  }
}

export function onThemeChange(listener: () => void) {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}
