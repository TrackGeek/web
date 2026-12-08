import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [devtools(), tanstackStart(), react(), tailwindcss()],
  resolve: {
    tsconfigPaths: true,
    dedupe: ["react", "react-dom"],
  },
  optimizeDeps: {
    include: [
      "@tanstack/react-devtools",
      "@tanstack/react-query-devtools",
      "@tanstack/react-router-devtools",
      "recharts",
    ],
  },
});
