import type { ErrorEvent } from "@sentry/nextjs";
import { describe, expect, it } from "vitest";

import { scrubBreadcrumb, scrubEvent, scrubText, scrubUrl } from "./scrub";

describe("scrubUrl", () => {
  it("quita el token de los enlaces de acceso, con y sin idioma", () => {
    expect(scrubUrl("https://ivanbcn.netlify.app/access/abc123XYZ")).toBe(
      "https://ivanbcn.netlify.app/access/[token]",
    );
    expect(scrubUrl("/es/access/abc123XYZ/")).toBe("/es/access/[token]/");
  });

  it("quita la query string y el hash", () => {
    expect(scrubUrl("/es/clients?q=Lucía#notas")).toBe("/es/clients");
  });

  it("deja igual las rutas sin datos", () => {
    expect(scrubUrl("/es/clients/7f0c")).toBe("/es/clients/7f0c");
  });
});

describe("scrubText", () => {
  it("quita emails y tokens de acceso", () => {
    expect(scrubText("Falló para lucia.f+box@gmail.com en /access/tok_9")).toBe(
      "Falló para [email] en /access/[token]",
    );
  });
});

describe("scrubEvent", () => {
  const event = (): ErrorEvent => ({
    type: undefined,
    message: "Sin acceso: marta@ivanbcn.test",
    transaction: "/es/access/secret-token",
    server_name: "netlify-lambda-1",
    user: { id: "u1", email: "marta@ivanbcn.test", ip_address: "1.2.3.4" },
    tags: { route: "/en/access/secret-token?x=1" },
    request: {
      url: "https://ivanbcn.netlify.app/es/clients?q=Lucía",
      method: "POST",
      cookies: { "sb-access-token": "jwt" },
      headers: { cookie: "sb=jwt", "user-agent": "Pixel" },
      data: { name: "Lucía Fernández" },
      query_string: "q=Lucía",
    },
    exception: {
      values: [{ type: "Error", value: "No existe lucia@example.com" }],
    },
    breadcrumbs: [
      {
        category: "navigation",
        data: { from: "/es/access/tok?x", to: "/es/home?y" },
      },
      { category: "fetch", data: { url: "/rest/v1/clients?name=eq.Lucía" } },
    ],
  });

  it("no deja datos personales ni tokens", () => {
    const scrubbed = scrubEvent(event());

    expect(scrubbed.user).toBeUndefined();
    expect(scrubbed.server_name).toBeUndefined();
    expect(scrubbed.request).toEqual({
      url: "https://ivanbcn.netlify.app/es/clients",
      method: "POST",
    });
    expect(scrubbed.message).toBe("Sin acceso: [email]");
    expect(scrubbed.exception?.values?.[0]?.value).toBe("No existe [email]");
    expect(scrubbed.transaction).toBe("/es/access/[token]");
    expect(scrubbed.tags?.route).toBe("/en/access/[token]?x=1");
    expect(scrubbed.breadcrumbs?.[0]?.data).toEqual({
      from: "/es/access/[token]",
      to: "/es/home",
    });
    expect(scrubbed.breadcrumbs?.[1]?.data).toEqual({
      url: "/rest/v1/clients",
    });

    const json = JSON.stringify(scrubbed);
    for (const leak of ["Lucía", "marta@", "secret-token", "jwt", "1.2.3.4"]) {
      expect(json).not.toContain(leak);
    }
  });

  it("de las migas de consola no deja los argumentos originales", () => {
    const crumb = scrubBreadcrumb({
      category: "console",
      message: "Error: falló para ana@example.com",
      data: {
        logger: "console",
        arguments: [{ message: "falló para ana@example.com" }],
      },
    });
    expect(crumb.message).toBe("Error: falló para [email]");
    expect(crumb.data).toEqual({ logger: "console" });
  });

  it("también limpia las migas que llegan antes del evento", () => {
    expect(
      scrubBreadcrumb({ message: "Login de ana@example.com" }).message,
    ).toBe("Login de [email]");
  });
});
