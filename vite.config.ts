import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// base: "./" 讓 build 產物用相對路徑，
// 放 GitHub Pages 的子路徑（username.github.io/repo/）也能直接開。
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
});
