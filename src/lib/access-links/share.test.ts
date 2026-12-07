// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import {
  accessLinkUrl,
  clientInviteMessage,
  clientRecoveryMessage,
  firstName,
} from "./share";

vi.mock("server-only", () => ({}));

let requestHeaders: Headers;
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));

const TOKEN = "t".repeat(43);

describe("accessLinkUrl", () => {
  it("usa el origen de la petición", async () => {
    requestHeaders = new Headers({ origin: "https://ivanbcn.netlify.app" });
    await expect(accessLinkUrl(TOKEN)).resolves.toBe(
      `https://ivanbcn.netlify.app/access/${TOKEN}`,
    );
  });

  it("sin origin, el host por https", async () => {
    requestHeaders = new Headers({
      host: "deploy-preview-9--ivanbcn.netlify.app",
    });
    await expect(accessLinkUrl(TOKEN)).resolves.toBe(
      `https://deploy-preview-9--ivanbcn.netlify.app/access/${TOKEN}`,
    );
  });
});

describe("firstName", () => {
  it("se queda con el nombre de pila", () => {
    expect(firstName("  Lucía Fernández-Garrido ")).toBe("Lucía");
    expect(firstName("Nora")).toBe("Nora");
  });
});

describe("clientInviteMessage", () => {
  it("va en español y en inglés, con el enlace una vez al final", async () => {
    const url = `https://ivanbcn.netlify.app/access/${TOKEN}`;
    await expect(clientInviteMessage("Lucía Fernández", url)).resolves.toBe(
      [
        "Hola Lucía, aquí tienes tu enlace para acceder a ivanbcn y ver tus entrenamientos (caduca en 7 días):",
        "Hi Lucía, here is your link to access ivanbcn and see your training sessions (expires in 7 days):",
        url,
      ].join("\n"),
    );
  });
});

describe("clientRecoveryMessage", () => {
  it("va en el idioma del cliente, con el enlace dentro", async () => {
    const url = `https://ivanbcn.netlify.app/access/${TOKEN}`;
    await expect(
      clientRecoveryMessage("Lucía Fernández", "es", url),
    ).resolves.toBe(
      `Hola Lucía, aquí tienes tu enlace para crear una nueva contraseña en ivanbcn: ${url} (caduca en 24 horas)`,
    );
    await expect(clientRecoveryMessage("Lucía", "en", url)).resolves.toMatch(
      /^Hi Lucía, here is your link to set a new password/,
    );
  });
});
