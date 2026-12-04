import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17212b",
        muted: "#52606d",
        accent: "#006b66",
        canvas: "#f7f7f4",
        line: "#d6dfdf",
      },
    },
  },
  plugins: [],
} satisfies Config;
