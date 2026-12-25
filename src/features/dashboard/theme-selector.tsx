"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

type ThemeChoice = "light" | "dark" | "system";

const themeStorageKey = "family-planner-theme";
const themeChoices: Array<{
  id: ThemeChoice;
  label: string;
  Icon: typeof Monitor;
}> = [
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
  { id: "system", label: "System", Icon: Monitor },
];

function isThemeChoice(value: string | null): value is ThemeChoice {
  return value === "light" || value === "dark" || value === "system";
}

function applyTheme(theme: ThemeChoice) {
  document.documentElement.dataset.theme = theme;
}

export function ThemeSelector() {
  const [selectedTheme, setSelectedTheme] = useState<ThemeChoice>("system");

  useEffect(() => {
    const storedTheme = window.localStorage.getItem(themeStorageKey);
    const initialTheme = isThemeChoice(storedTheme) ? storedTheme : "system";

    setSelectedTheme(initialTheme);
    applyTheme(initialTheme);
  }, []);

  function chooseTheme(theme: ThemeChoice) {
    setSelectedTheme(theme);
    window.localStorage.setItem(themeStorageKey, theme);
    applyTheme(theme);
  }

  return (
    <div className="theme-selector" aria-label="Theme selector" role="group">
      {themeChoices.map(({ id, label, Icon }) => (
        <button
          aria-pressed={selectedTheme === id}
          className="theme-choice"
          key={id}
          onClick={() => chooseTheme(id)}
          type="button"
        >
          <Icon size={15} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
