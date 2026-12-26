import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "../../packages/ui/src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f6f7f5",
          100: "#e8ebe4",
          200: "#d2d8ca",
          600: "#3d4f3a",
          700: "#2f3e2d",
          800: "#232e22",
          900: "#171f16",
        },
      },
    },
  },
  plugins: [],
};

export default config;
