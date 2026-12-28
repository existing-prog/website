import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// Les prototypes (lab/) restent dans le dépôt et s’ouvrent avec `npm run dev`, mais
// ne sont pas publiés : seul `npm run build:lab` les ajoute au build.
const lab = {
  pizzaLab: "lab/pizza-3d/index.html",
  pizzaGesture: "lab/pizza-gesture/index.html",
  pizzaCartoon: "lab/pizza-cartoon/index.html",
  pizzaBlender: "lab/pizza-blender/index.html",
};
// Sur le site, Three.js est chargé à la demande (import dynamique de
// src/world/worldScene.ts) : jamais au premier affichage.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: "/website/",
  build: {
    rollupOptions: { input: { main: "index.html", ...(mode === "lab" ? lab : {}) } },
  },
}));
