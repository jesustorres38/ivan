import { createCn } from "cn/config";

/**
 * Combina clases de Tailwind resolviendo conflictos (como clsx + tailwind-merge).
 *
 * Registra la escala tipográfica del design system (src/app/globals.css). Sin esto, `cn` toma
 * `text-label-lg` por un color y la elimina al combinarla con `text-primary-foreground`.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "display-lg",
            "display-lg-mobile",
            "headline-lg",
            "headline-lg-mobile",
            "headline-md",
            "title-lg",
            "title-md",
            "body-lg",
            "body-md",
            "label-lg",
            "label-md",
            "label-sm",
            "mono-md",
          ],
        },
      ],
    },
  },
});
