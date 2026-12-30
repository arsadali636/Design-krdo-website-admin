import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "../../packages/ui/src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      colors: {
        forest: {
          DEFAULT: "#153C32",
          dark: "#102E26",
          soft: "#EBF1EE",
        },
        sage: {
          DEFAULT: "#8FA99A",
          light: "#D7E2DC",
        },
        brass: {
          DEFAULT: "#B99A62",
          soft: "#F7F2E8",
        },
        canvas: "#F7F8F5",
        ink: "#202622",
        muted: "#737B75",
        line: "#E7EAE5",
        brand: {
          50: "#F7F8F5",
          100: "#EBF1EE",
          200: "#D7E2DC",
          600: "#1D5144",
          700: "#153C32",
          800: "#102E26",
          900: "#0B201A",
        },
      },
    },
  },
  plugins: [],
};

export default config;
