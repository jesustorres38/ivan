import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Sin las funciones globales de Vitest, Testing Library no limpia el DOM por sí sola
afterEach(() => {
  cleanup();
});
