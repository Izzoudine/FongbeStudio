import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0f1115",
        panel: "#1a1d24",
        panel2: "#222630",
        border: "#2a2f3a",
        // Form field borders: 3:1 against the panels (WCAG 1.4.11).
        control: "#6b7385",
        muted: "#8a93a6",
        accent: "#6ea8ff",
        accent2: "#4b8bff",
        ok: "#58d68d",
        warn: "#f1c40f",
        // 4.5:1 or more on bg, panel and panel2 (WCAG 1.4.3).
        err: "#ff6b5e",
      },
      fontFamily: {
        mono: ["JetBrains Mono", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
