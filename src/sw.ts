/// <reference lib="webworker" />
import { Serwist, type PrecacheEntry, type SerwistGlobalConfig } from "serwist";

// Service worker de la app (F5-06). Lo compila y lo sirve src/app/serwist/[path]/route.ts.
//
// Solo guarda los archivos estáticos de la versión publicada (JS, CSS e iconos), para que la app
// abra rápido. Las páginas y los datos van siempre a la red: son privados de cada usuario y el modo
// sin conexión llega después de la v1.0 (docs/plan.md). Por eso no hay runtimeCaching.

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    // Lista de archivos de la versión, que Serwist inyecta al compilar
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // Una versión nueva toma el control enseguida y borra los archivos de la anterior
  skipWaiting: true,
  clientsClaim: true,
  disableDevLogs: true,
});

serwist.addEventListeners();
