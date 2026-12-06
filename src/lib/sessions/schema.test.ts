import { describe, expect, it } from "vitest";

import {
  durationChoice,
  sessionFieldErrors,
  sessionFormInput,
  sessionSchema,
  type SessionFormValues,
} from "./schema";

const today = "2026-12-05";
const schema = sessionSchema(today);

const values: SessionFormValues = {
  date: today,
  duration: "60",
  durationCustom: "",
  type: "technique",
  intensity: "",
  objective: "",
  toImprove: "",
  wentWell: "",
  addNote: false,
  note: "",
};

function errors(overrides: Partial<SessionFormValues>) {
  const result = schema.safeParse({ ...values, ...overrides });
  return result.success ? {} : sessionFieldErrors(result.error);
}

describe("sessionSchema", () => {
  it("convierte el formulario en la fila de la tabla", () => {
    expect(
      schema.parse({
        ...values,
        duration: "other",
        durationCustom: " 75 ",
        type: "sparring",
        intensity: "8",
        objective: "  Tres asaltos  ",
        wentWell: "Buena distancia",
      }),
    ).toEqual({
      date: today,
      duration_min: 75,
      type: "sparring",
      intensity: 8,
      objective: "Tres asaltos",
      to_improve: null,
      went_well: "Buena distancia",
      note: null,
    });
  });

  it("con el interruptor encendido, guarda la nota sin espacios de más", () => {
    expect(
      schema.parse({ ...values, addNote: true, note: "  Estira al acabar " })
        .note,
    ).toBe("Estira al acabar");
  });

  it("sin el interruptor, o vacía, no hay nota", () => {
    expect(schema.parse({ ...values, note: "Estira" }).note).toBeNull();
    expect(schema.parse({ ...values, addNote: true, note: "   " }).note).toBe(
      null,
    );
  });

  it("rechaza una nota demasiado larga solo si se va a guardar", () => {
    const note = "a".repeat(5001);
    expect(errors({ addNote: true, note })).toEqual({ note: "noteTooLong" });
    expect(errors({ note })).toEqual({});
  });

  it("la intensidad y los textos son opcionales", () => {
    expect(schema.parse(values)).toMatchObject({
      duration_min: 60,
      intensity: null,
      objective: null,
    });
  });

  it("un grupo de radios sin marcar (null) cuenta como no elegido", () => {
    const parsed = schema.parse({ ...values, intensity: null });
    expect(parsed.intensity).toBeNull();
    expect(
      sessionFieldErrors(schema.safeParse({ ...values, type: null }).error!),
    ).toEqual({ type: "typeRequired" });
  });

  it("hay que elegir el tipo", () => {
    expect(errors({ type: "" })).toEqual({ type: "typeRequired" });
    expect(errors({ type: "boxing" })).toEqual({ type: "typeRequired" });
  });

  it.each([
    ["", "dateInvalid"],
    ["5/12/2026", "dateInvalid"],
    ["2026-02-30", "dateInvalid"],
    ["1999-12-31", "dateInvalid"],
    ["2026-12-06", "dateInFuture"],
  ])("rechaza la fecha %s", (date, code) => {
    expect(errors({ date })).toEqual({ date: code });
  });

  it("acepta una fecha pasada", () => {
    expect(errors({ date: "2026-11-30" })).toEqual({});
  });

  it.each(["", "0", "601", "45.5", "abc"])(
    "rechaza la duración escrita %j",
    (durationCustom) => {
      expect(errors({ duration: "other", durationCustom })).toEqual({
        durationCustom: "durationInvalid",
      });
    },
  );

  it("ignora la duración escrita si hay un botón elegido", () => {
    expect(errors({ duration: "45", durationCustom: "abc" })).toEqual({});
  });

  it("rechaza una intensidad fuera de 1–10 y textos demasiado largos", () => {
    expect(
      errors({ intensity: "11" as SessionFormValues["intensity"] }),
    ).toEqual({
      intensity: "intensityInvalid",
    });
    expect(errors({ toImprove: "a".repeat(2001) })).toEqual({
      toImprove: "textTooLong",
    });
  });
});

describe("sessionFormInput", () => {
  it("lee el formulario enviado; el interruptor llega solo si está encendido", () => {
    const formData = new FormData();
    formData.set("date", today);
    formData.set("note", "Estira");
    expect(sessionFormInput(formData)).toMatchObject({
      date: today,
      type: "",
      addNote: false,
      note: "Estira",
    });
    formData.set("addNote", "on");
    expect(sessionFormInput(formData).addNote).toBe(true);
  });
});

describe("durationChoice", () => {
  it("usa el botón si la duración tiene uno y si no, Otra", () => {
    expect(durationChoice(45)).toEqual({ duration: "45", durationCustom: "" });
    expect(durationChoice(75)).toEqual({
      duration: "other",
      durationCustom: "75",
    });
  });
});
