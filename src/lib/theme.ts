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

/**
 * Repeats BOOT_SCRIPT's theme choice after React has replaced the whole
 * document, which drops the attribute and does not run scripts again.
 */
export function restoreTheme() {
  try {
    if (localStorage.getItem(STORAGE_KEY) === "light") setTheme("light");
  } catch {
    // Storage can be blocked. Dark is the default.
  }
}

/** Makes the browser's own bar match the page. */
export function syncBrowserBar() {
  const canvas = getComputedStyle(document.documentElement)
    .getPropertyValue("--canvas")
    .trim();
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", canvas);
}

export function onThemeChange(listener: () => void) {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}
