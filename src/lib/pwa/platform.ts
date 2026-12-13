/** Móvil en el que se instala la app: cambia cómo se explica (Safari o Chrome). */
export type InstallPlatform = "ios" | "android";

/**
 * iPhone o Android a partir del navegador, o null en cualquier otro dispositivo (el aviso de
 * instalar solo tiene sentido en el móvil). El iPad con iPadOS se presenta como un Mac: se
 * reconoce porque tiene pantalla táctil.
 */
export function detectInstallPlatform(
  userAgent: string,
  maxTouchPoints: number,
): InstallPlatform | null {
  if (/iPhone|iPad|iPod/.test(userAgent)) return "ios";
  if (/Macintosh/.test(userAgent) && maxTouchPoints > 1) return "ios";
  if (/Android/.test(userAgent)) return "android";
  return null;
}

/** Si la app se está usando ya instalada (abierta desde el icono, sin la barra del navegador). */
export function isRunningInstalled(win: Window): boolean {
  return (
    win.matchMedia("(display-mode: standalone)").matches ||
    // Safari del iPhone no admite display-mode en versiones antiguas
    (win.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Clave de localStorage: el aviso de instalar ya se ha cerrado en este navegador. */
export const installNoticeDismissedKey = "ivanbcn:install-notice-dismissed";
