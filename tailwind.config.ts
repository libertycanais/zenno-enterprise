import type { Config } from "tailwindcss";

// Base Tailwind configuration (tooling only). The design system and theme
// tokens are built in packages/ui / apps/web during phase B.5.
export default {
  content: ["./apps/**/*.{ts,tsx}", "./packages/**/*.{ts,tsx}"],
  theme: {
    extend: {},
  },
  plugins: [],
} satisfies Config;
