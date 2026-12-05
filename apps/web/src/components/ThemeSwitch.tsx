"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "bf-theme";

export type ThemeChoice = "light" | "dark";

/** What the page is showing right now, including an unset preference. */
export function resolvedTheme(): ThemeChoice {
  const explicit = document.documentElement.getAttribute("data-theme");
  if (explicit === "light" || explicit === "dark") return explicit;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(choice: ThemeChoice) {
  document.documentElement.setAttribute("data-theme", choice);
  document.documentElement.style.colorScheme = choice;
  localStorage.setItem(STORAGE_KEY, choice);
  const color = choice === "dark" ? "#0B1D30" : "#F1F4F8";
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.setAttribute("content", color);
  }
}

function Sun() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none">
      <circle cx="8" cy="8" r="2.25" stroke="currentColor" strokeWidth="1.5" />
      <path
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        d="M8 1.25v1.5M8 13.25v1.5M1.25 8h1.5M13.25 8h1.5M3.1 3.1l1.05 1.05M11.85 11.85l1.05 1.05M3.1 12.9l1.05-1.05M11.85 4.15l1.05-1.05"
      />
    </svg>
  );
}

function Moon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      <path d="M9.4 1.4a5.7 5.7 0 1 0 5.2 8.5A4.55 4.55 0 0 1 9.4 1.4Z" />
    </svg>
  );
}

/**
 * Light / dark, stored on the device.
 *
 * Both choices stay visible; the filled one is the mode in use. An inline
 * script in the layout applies a saved choice before paint, so this only has
 * to catch up after hydration.
 */
export function ThemeSwitch({ tone = "page" }: { tone?: "page" | "deep" }) {
  const [mode, setMode] = useState<ThemeChoice | null>(null);

  useEffect(() => {
    setMode(resolvedTheme());
  }, []);

  const onDeep = tone === "deep";
  const shell = onDeep ? "border-white/20 bg-white/5" : "border-line bg-surface-sunk";
  const idle = onDeep ? "text-on-deep-soft hover:text-on-deep" : "text-ink-faint hover:text-ink";
  const selected = onDeep ? "bg-white/15 text-on-deep" : "bg-surface text-ink";

  return (
    <div
      role="group"
      aria-label="Appearance"
      className={`inline-flex rounded-full border p-0.5 ${shell}`}
    >
      {(
        [
          ["light", "Light mode", <Sun key="sun" />],
          ["dark", "Dark mode", <Moon key="moon" />],
        ] as const
      ).map(([choice, label, icon]) => {
        const on = mode === choice;
        return (
          <button
            key={choice}
            type="button"
            aria-pressed={on}
            aria-label={label}
            title={label}
            onClick={() => {
              applyTheme(choice);
              setMode(choice);
            }}
            className={`rounded-full p-1.5 transition-colors ${on ? selected : idle}`}
          >
            {icon}
          </button>
        );
      })}
    </div>
  );
}
