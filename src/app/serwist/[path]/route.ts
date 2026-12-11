import { createSerwistRoute } from "@serwist/turbopack";

/**
 * Sirve el service worker (/serwist/sw.js): compila src/sw.ts con esbuild-wasm e inyecta la lista
 * de archivos estáticos que guarda.
 *
 * Tiene que generarse al construir la app: en el servidor no están src/sw.ts ni .next/static para
 * compilarlo en cada petición. Con cacheComponents, el GET de createSerwistRoute no se prerenderiza
 * por sí solo (y su configuración de segmento, dynamic o revalidate, no se admite), así que la
 * compilación va dentro de "use cache" y generateStaticParams fija qué archivos existen.
 */
const serwist = createSerwistRoute({
  swSrc: "src/sw.ts",
  // Sin sw.js.map: no hace falta publicar el código fuente del service worker
  esbuildOptions: { sourcemap: false },
});

export const generateStaticParams = serwist.generateStaticParams;

async function compiledFile(path: string): Promise<string> {
  "use cache";
  const response = await serwist.GET(new Request("http://localhost"), {
    params: Promise.resolve({ path }),
  });
  return response.text();
}

export async function GET(
  _request: Request,
  { params }: RouteContext<"/serwist/[path]">,
) {
  const { path } = await params;
  return new Response(await compiledFile(path), {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      // Se registra con alcance "/" aunque se sirva desde /serwist/
      "Service-Worker-Allowed": "/",
    },
  });
}
