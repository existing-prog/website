import { lazy, type ComponentType } from "react";

/**
 * Page chargée à la demande, que l’on peut aussi précharger. Une fois le code
 * reçu, le composant s’affiche dès le premier rendu : `lazy` lit une promesse
 * déjà résolue de façon asynchrone et montrerait sinon l’écran d’attente.
 */
export function lazyPage<P>(load: () => Promise<{ default: ComponentType<P> }>) {
  type Module = { default: ComponentType<P> };
  let loaded: Module | undefined;
  const preload = () => load().then((module) => (loaded = module));
  const Page = lazy<ComponentType<P>>(() => {
    if (!loaded) return preload();
    const module = loaded;
    return {
      then: (resolve: (module: Module) => void) => resolve(module),
    } as unknown as Promise<Module>;
  });
  return [Page, preload] as const;
}
