import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        canvas: "#F8F7F4",
        surface: "#FFFFFF",
        inset: "#F3F2EE",
        ink: {
          DEFAULT: "#18181B",
          secondary: "#52525B",
          muted: "#71717A",
        },
        civic: {
          DEFAULT: "#0F3D3E",
          hover: "#134E4F",
          tint: "#ECFDF5",
        },
        hairline: "#E4E4E7",
      },
    },
  },
  plugins: [],
};
export default config;
