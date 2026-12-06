import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearSessionDraft,
  isUntouched,
  readSessionDraft,
  sessionDraftKey,
  writeSessionDraft,
} from "./draft";
import type { SessionFormValues } from "./schema";

const values: SessionFormValues = {
  date: "2026-12-05",
  duration: "60",
  durationCustom: "",
  type: "technique",
  intensity: "",
  objective: "Guardia",
  toImprove: "",
  wentWell: "",
  addNote: true,
  note: "Estira al acabar",
};

const key = sessionDraftKey("t1", "c1");

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("borrador de sesión", () => {
  it("la clave es de un entrenador y un cliente", () => {
    expect(key).toBe("ivanbcn:session-draft:t1:c1");
  });

  it("guarda y recupera los valores con la misma última sesión", () => {
    expect(writeSessionDraft(key, "s1", values)).toBe(true);
    expect(readSessionDraft(key, "s1")).toEqual(values);
    expect(readSessionDraft(key, "s1")).toEqual(values);
  });

  it("también sin sesiones previas", () => {
    writeSessionDraft(key, null, values);
    expect(readSessionDraft(key, null)).toEqual(values);
  });

  it("si la última sesión ha cambiado, ya se guardó: lo borra", () => {
    writeSessionDraft(key, null, values);
    expect(readSessionDraft(key, "s2")).toBeNull();
    expect(localStorage.getItem(key)).toBeNull();
  });

  it("solo guarda los campos del formulario", () => {
    writeSessionDraft(key, "s1", {
      ...values,
      extra: "x",
    } as unknown as SessionFormValues);
    expect(JSON.parse(localStorage.getItem(key)!).values).toEqual(values);
  });

  it.each([
    ["JSON roto", "{"],
    ["otra versión", JSON.stringify({ version: 2, base: "s1", values })],
    [
      "un valor imposible",
      JSON.stringify({
        version: 1,
        base: "s1",
        values: { ...values, type: "boxeo" },
      }),
    ],
  ])("descarta un borrador con %s", (_, raw) => {
    localStorage.setItem(key, raw);
    expect(readSessionDraft(key, "s1")).toBeNull();
    expect(localStorage.getItem(key)).toBeNull();
  });

  it("un borrador de antes de la nota sigue valiendo, sin nota", () => {
    const old: Partial<SessionFormValues> = { ...values };
    delete old.addNote;
    delete old.note;
    localStorage.setItem(
      key,
      JSON.stringify({ version: 1, base: "s1", values: old }),
    );
    expect(readSessionDraft(key, "s1")).toEqual({
      ...values,
      addNote: false,
      note: "",
    });
  });

  it("clearSessionDraft lo borra", () => {
    writeSessionDraft(key, "s1", values);
    clearSessionDraft(key);
    expect(readSessionDraft(key, "s1")).toBeNull();
  });

  it("si el almacenamiento falla, sigue sin borrador", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Lleno", "QuotaExceededError");
    });
    expect(writeSessionDraft(key, "s1", values)).toBe(false);
    expect(readSessionDraft(key, "s1")).toBeNull();
  });

  it("isUntouched compara como texto", () => {
    expect(isUntouched({ ...values }, values)).toBe(true);
    expect(isUntouched({ ...values, objective: "Otra" }, values)).toBe(false);
    expect(isUntouched({ ...values, addNote: false }, values)).toBe(false);
  });
});
