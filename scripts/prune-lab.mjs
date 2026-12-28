/**
 * Après `vite build` : retire de dist/ les fichiers de public/ que seuls les
 * prototypes utilisent et les originaux non affichés. Ils restent dans le dépôt.
 * Un chemin absent fait échouer le build : la liste doit suivre public/.
 */
import { rm } from "node:fs/promises";

const unpublished = [
  "assets/models",
  "assets/pizza-blender-motion",
  "assets/pizza-blender-review",
  "assets/image_2026-11-15_191343813.png",
  "fonts/dm-sans.ttf",
  "fonts/space-grotesk.ttf",
];
await Promise.all(unpublished.map((path) => rm(`dist/${path}`, { recursive: true })));
console.log(`prune-lab: ${unpublished.length} unpublished paths removed`);
