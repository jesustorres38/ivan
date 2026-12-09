import {
  type MessageFormatElement,
  parse,
  TYPE,
} from "@formatjs/icu-messageformat-parser";
import { describe, expect, it } from "vitest";

import { locales } from "@/i18n/routing";

import en from "../../messages/en.json";
import es from "../../messages/es.json";

/**
 * Los archivos de mensajes se comprueban entre sí: si a un idioma le falta una clave, o un texto
 * usa una variable ({name}) o una etiqueta (<time>) que el otro no tiene, el CI falla. Que el código
 * solo use claves que existen lo comprueban los tipos (src/global.d.ts).
 */
const messages: Record<string, object> = { es, en };

/** Todas las hojas del árbol: { "Login.title": "Entrar", … }. */
function flatten(obj: object, prefix = ""): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(obj).flatMap(([key, value]) =>
      typeof value === "object" && value !== null
        ? Object.entries(flatten(value, `${prefix}${key}.`))
        : [[`${prefix}${key}`, value]],
    ),
  );
}

/** Variables y etiquetas de un mensaje ICU, también dentro de plurales y selects. */
function argumentsOf(message: string): string[] {
  const found = new Set<string>();
  function walk(elements: MessageFormatElement[]) {
    for (const element of elements) {
      switch (element.type) {
        case TYPE.argument:
        case TYPE.number:
        case TYPE.date:
        case TYPE.time:
          found.add(`{${element.value}}`);
          break;
        case TYPE.plural:
        case TYPE.select:
          found.add(`{${element.value}}`);
          for (const option of Object.values(element.options)) {
            walk(option.value);
          }
          break;
        case TYPE.tag:
          found.add(`<${element.value}>`);
          walk(element.children);
          break;
      }
    }
  }
  walk(parse(message));
  return [...found].sort();
}

const flat = Object.fromEntries(
  Object.entries(messages).map(([locale, tree]) => [locale, flatten(tree)]),
);
const keys = Object.keys(flat.es).sort();

describe("mensajes", () => {
  it("hay un archivo por cada idioma de la app", () => {
    expect(Object.keys(messages).sort()).toEqual([...locales].sort());
  });

  it.each(locales.filter((locale) => locale !== "es"))(
    "%s tiene las mismas claves que el español",
    (locale) => {
      expect(Object.keys(flat[locale]).sort()).toEqual(keys);
    },
  );

  it.each(locales)("%s: todos los textos son cadenas no vacías", (locale) => {
    const invalid = Object.entries(flat[locale])
      .filter(([, value]) => typeof value !== "string" || value.trim() === "")
      .map(([key]) => key);
    expect(invalid).toEqual([]);
  });

  it.each(locales)("%s: todos los textos son ICU válido", (locale) => {
    const invalid = Object.entries(flat[locale]).filter(([, value]) => {
      try {
        parse(value as string);
        return false;
      } catch {
        return true;
      }
    });
    expect(invalid.map(([key]) => key)).toEqual([]);
  });

  it("las traducciones usan las mismas variables y etiquetas que el español", () => {
    const mismatches = locales
      .filter((locale) => locale !== "es")
      .flatMap((locale) =>
        keys
          .filter((key) => typeof flat[locale][key] === "string")
          .map((key) => ({
            key: `${locale}:${key}`,
            es: argumentsOf(flat.es[key] as string),
            other: argumentsOf(flat[locale][key] as string),
          }))
          .filter(({ es, other }) => es.join() !== other.join()),
      );
    expect(mismatches).toEqual([]);
  });
});
