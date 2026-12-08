import { createNavigation } from "next-intl/navigation";

import { routing } from "./routing";

/**
 * Enlaces que añaden el idioma actual a la ruta: `<Link href="/clients">` lleva a /es/clients o a
 * /en/clients. Usa siempre este Link en vez del de next/link para las rutas de la app.
 */
export const { Link } = createNavigation(routing);
