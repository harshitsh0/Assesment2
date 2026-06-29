import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17211f",
        paper: "#f8faf7",
        mint: "#1f9d84",
        coral: "#d95f43",
        plum: "#684b78"
      },
      boxShadow: {
        focus: "0 0 0 3px rgba(31, 157, 132, 0.28)"
      }
    }
  },
  plugins: []
};

export default config;
