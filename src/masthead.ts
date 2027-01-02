// The masthead every page shares: its icons, and the colour scheme toggle.
import { createIcons, type IconNode, Moon, ShieldCheck, Sun } from "lucide";
import { bySelector } from "./dom.ts";
import { load, save } from "./storage.ts";
import {
  parseTheme,
  THEME_KEY,
  type Theme,
  ThemeSchema,
} from "./validation.ts";

// Draws the masthead's icons with any the page adds.
export function drawIcons(icons: Record<string, IconNode> = {}) {
  createIcons({
    icons: { Moon, ShieldCheck, Sun, ...icons },
    attrs: { "aria-hidden": "true" },
  });
}

// The page follows the system scheme unless the reader overrides it. The
// toggle switches to the opposite of what is shown; switching back to the
// system's scheme clears the override rather than pinning it. CSS maps the
// meta tag to `color-scheme`, and an inline script in each page's head
// applies a stored override before first paint.
const schemeMeta = bySelector('meta[name="color-scheme"]', HTMLMetaElement);
const themeToggle = bySelector("#theme-toggle", HTMLButtonElement);
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const applyScheme = () => {
  schemeMeta.content = parseTheme(load(THEME_KEY));
};

themeToggle.addEventListener("click", () => {
  const system: Theme = systemDark.matches ? "dark" : "light";
  const current = ThemeSchema.safeParse(schemeMeta.content);
  const shown: Theme = current.success ? current.data : system;
  const target: Theme = shown === "dark" ? "light" : "dark";
  const override = target === system ? null : target;
  save(THEME_KEY, override);
  schemeMeta.content = override ?? "light dark";
});
addEventListener("storage", ({ key }) => key === THEME_KEY && applyScheme());
