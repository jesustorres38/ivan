import { describe, expect, it } from "vitest";

import {
  clientHomePath,
  clientHomePathWith,
  clientSessionPath,
} from "./routes";

describe("clientHomePathWith", () => {
  it("sin nada, el inicio", () => {
    expect(clientHomePathWith({})).toBe(clientHomePath);
    expect(clientHomePath).toBe("/home");
  });

  it("con más sesiones y todas las notas", () => {
    expect(clientHomePathWith({ sessions: 40 })).toBe("/home?sessions=40");
    expect(clientHomePathWith({ allNotes: true, sessions: 40 })).toBe(
      "/home?notes=all&sessions=40",
    );
  });
});

describe("clientSessionPath", () => {
  it("cuelga del inicio", () => {
    expect(clientSessionPath("s1")).toBe("/home/sessions/s1");
  });
});
