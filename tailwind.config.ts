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
        muted: "#8a93a6",
        accent: "#6ea8ff",
        accent2: "#4b8bff",
        ok: "#58d68d",
        warn: "#f1c40f",
        err: "#e74c3c",
      },
      fontFamily: {
        mono: ["JetBrains Mono", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
