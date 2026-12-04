import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
        colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        border: "var(--border)",
        brand: {
          blue: "#3B82F6",
          blueDark: "#2563EB",
          black: "#09090B",
          gray: "#27272A",
        },
      },
      fontFamily: {
        sans: ['"Segoe UI"', '"Segoe UI Web"', "system-ui", "-apple-system", "BlinkMacSystemFont", "Roboto", '"Helvetica Neue"', "sans-serif"],
        mono: ["var(--font-geist-mono)", "monospace"],
      },
      fontSize: {
        "display": ["4rem", { lineHeight: "1.1", fontWeight: "700" }],
        "hero": ["3rem", { lineHeight: "1.15", fontWeight: "700" }],
        "h1": ["2.5rem", { lineHeight: "1.2", fontWeight: "700" }],
        "h2": ["2rem", { lineHeight: "1.25", fontWeight: "600" }],
        "h3": ["1.5rem", { lineHeight: "1.3", fontWeight: "600" }],
        "body": ["1rem", { lineHeight: "1.6" }],
        "body-lg": ["1.25rem", { lineHeight: "1.6" }],
      },
      animation: {
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
    },
  },
  plugins: [],
};
export default config;
