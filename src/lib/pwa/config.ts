/**
 * Datos de la app instalable (PWA), compartidos por el manifest, las metaetiquetas del layout y el
 * registro del service worker. Colores e iconos: docs/design-system.md, "Icono y nombre de la app".
 */

/** Nombre visible bajo el icono: cabe en cualquier móvil. Es una marca: no se traduce. */
export const appName = "ivanbcn";

/** Color de tema (barra de estado en Android): `primary` del design system. */
export const themeColor = "#0037b0";

/** Fondo de la pantalla de carga en Android: `background` del design system. */
export const backgroundColor = "#f7f9fb";

/** Iconos en public/icons/. El de 512 vale también como maskable: el dibujo está en la zona segura. */
export const icons = {
  any: [
    { src: "/icons/icon-192.png", sizes: "192x192" },
    { src: "/icons/icon-512.png", sizes: "512x512" },
  ],
  maskable: { src: "/icons/icon-maskable-512.png", sizes: "512x512" },
  apple: "/icons/apple-touch-icon.png",
} as const;

/** Dónde se sirve el service worker (src/app/serwist/[path]/route.ts compila src/sw.ts). */
export const serviceWorkerUrl = "/serwist/sw.js";
