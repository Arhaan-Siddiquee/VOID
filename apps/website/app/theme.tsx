"use client";
import { Moon, Sun } from "lucide-react";

export function Theme() {
  return (
    <button
      className="theme"
      aria-label="Switch light or dark theme"
      title="Switch light or dark theme"
      onClick={() => {
        const root = document.documentElement;
        const theme = root.dataset.theme === "dark" ? "light" : "dark";
        root.dataset.theme = theme;
        try {
          localStorage.setItem("void-theme", theme);
        } catch {
          // Keep the theme active in this document when storage is blocked.
        }
      }}
    >
      <Moon />
      <Sun />
    </button>
  );
}
