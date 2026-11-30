import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

// Two19 Labs brand tokens (see two19labs.in / Two19-Labs-Website tailwind.config.js)
const config: Config = {
  darkMode: "media",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "rgb(var(--paper) / <alpha-value>)",
        card: "rgb(var(--card) / <alpha-value>)",
        ink: {
          DEFAULT: "rgb(var(--ink) / <alpha-value>)",
          soft: "rgb(var(--ink-soft) / <alpha-value>)",
        },
        line: "rgb(var(--line) / <alpha-value>)",
        blue: {
          DEFAULT: "#2540ff",
          50: "#eef0ff",
          100: "#dfe3ff",
          200: "#c2c9ff",
          300: "#9aa6ff",
          400: "#6b7bff",
          500: "#2540ff",
          600: "#1a30d9",
        },
      },
      fontFamily: {
        sans: ["var(--font-archivo)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      letterSpacing: { tightest: "-0.04em", tight2: "-0.03em" },
      borderRadius: { pill: "100px", band: "28px" },
    },
  },
  plugins: [typography],
};

export default config;
