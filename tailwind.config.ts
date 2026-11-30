import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

// PaperWise tokens, matched to onestop.two19labs.in (light, minimal).
const config: Config = {
  darkMode: "class", // light only for now; nothing toggles the class
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f6f6f4",          // app background
        card: "#ffffff",
        ink: { DEFAULT: "#1a1a19", soft: "#55534d", faint: "#8a877f" },
        line: "#e7e6e2",
        hover: "#efeeeb",
        blue: {
          DEFAULT: "#0f3ffe",
          50: "#eef2ff",
          100: "#dfe6ff",
          200: "#bfcdff",
          300: "#93a9ff",
          400: "#5d7cff",
          500: "#0f3ffe",
          600: "#0b33d6",
        },
      },
      fontFamily: {
        sans: ["var(--font-archivo)", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      letterSpacing: { tight2: "-0.02em" },
      borderRadius: { pill: "100px" },
    },
  },
  plugins: [typography],
};

export default config;
