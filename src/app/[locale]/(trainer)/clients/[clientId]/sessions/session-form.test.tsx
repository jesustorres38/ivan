import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { writeSessionDraft } from "@/lib/sessions/draft";
import type { SessionFormValues } from "@/lib/sessions/schema";

import es from "../../../../../../../messages/es.json";

import { SessionForm } from "./session-form";

const defaults: SessionFormValues = {
  date: "2026-12-05",
  duration: "45",
  durationCustom: "",
  type: "",
  intensity: "",
  objective: "",
  toImprove: "",
  wentWell: "",
  addNote: false,
  note: "",
};

const draftKey = "ivanbcn:session-draft:t1:c1";

function storedDraft() {
  const raw = localStorage.getItem(draftKey);
  return raw ? JSON.parse(raw) : null;
}

beforeEach(() => localStorage.clear());

function renderForm(
  defaultValues: Partial<SessionFormValues> = {},
  action = vi.fn<(state: object, formData: FormData) => Promise<object>>(
    async () => ({}),
  ),
) {
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <SessionForm
        clientName="Lucía Fernández"
        today="2026-12-05"
        defaultValues={{ ...defaults, ...defaultValues }}
        lastDurationMin={45}
        closeHref="/clients"
        mode="new"
        draft={{ key: draftKey, base: "s1" }}
        action={action}
      />
    </NextIntlClientProvider>,
  );
  return action;
}

describe("SessionForm", () => {
  it("abre con la fecha de hoy y la última duración elegida", () => {
    renderForm();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Nueva sesión de Lucía Fernández",
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Fecha")).toHaveValue("2026-12-05");
    expect(
      screen.getByRole("group", { name: "Duración Última: 45 min" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "45 min" })).toBeChecked();
    expect(
      screen.getByRole("link", { name: "Cerrar sin guardar" }),
    ).toHaveAttribute("href", "/es/clients");
  });

  it("con una duración sin botón, marca Otra con los minutos escritos", () => {
    renderForm({ duration: "other", durationCustom: "75" });

    expect(screen.getByRole("radio", { name: "Otra" })).toBeChecked();
    expect(screen.getByLabelText("Duración en minutos")).toHaveValue(75);
  });

  it("el campo de minutos solo aparece con Otra", async () => {
    const user = userEvent.setup();
    renderForm();

    expect(screen.queryByLabelText("Duración en minutos")).toBeNull();
    await user.click(screen.getByText("Otra"));
    expect(screen.getByLabelText("Duración en minutos")).toHaveFocus();
  });

  it("la intensidad se quita tocándola otra vez", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByText("7"));
    expect(screen.getByRole("radio", { name: "7" })).toBeChecked();
    await user.click(screen.getByText("7"));
    expect(screen.getByRole("radio", { name: "7" })).not.toBeChecked();
  });

  it("sin intensidad, después de quitarla, se puede guardar", async () => {
    const user = userEvent.setup();
    const action = renderForm();

    await user.click(screen.getByText("Sparring"));
    await user.click(screen.getByText("7"));
    await user.click(screen.getByText("7"));
    await user.click(screen.getByRole("button", { name: "Guardar sesión" }));

    await vi.waitFor(() => expect(action).toHaveBeenCalledOnce());
    expect(action.mock.calls[0][1].get("intensity")).toBeNull();
  });

  it("no envía sin tipo y lo explica", async () => {
    const user = userEvent.setup();
    const action = renderForm();

    await user.click(screen.getByRole("button", { name: "Guardar sesión" }));

    expect(
      await screen.findByText("Elige el tipo de sesión."),
    ).toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it("con el tipo elegido, envía el formulario", async () => {
    const user = userEvent.setup();
    const action = renderForm();

    await user.click(screen.getByText("Sparring"));
    await user.type(screen.getByLabelText("Objetivo de la sesión"), "Guardia");
    await user.click(screen.getByRole("button", { name: "Guardar sesión" }));

    await vi.waitFor(() => expect(action).toHaveBeenCalledOnce());
    const formData = action.mock.calls[0][1];
    expect(Object.fromEntries(formData)).toMatchObject({
      date: "2026-12-05",
      duration: "45",
      type: "sparring",
      objective: "Guardia",
    });
  });

  describe("nota", () => {
    it("el interruptor «Añadir nota» despliega el campo y lo enfoca", async () => {
      const user = userEvent.setup();
      renderForm();

      const toggle = screen.getByRole("switch", { name: /Añadir nota/ });
      expect(toggle).not.toBeChecked();
      expect(toggle).toHaveAccessibleDescription(
        "La verá el cliente en su historial",
      );
      // El campo se oculta con CSS (group-has-checked), que jsdom no aplica
      expect(
        screen.getByLabelText("Nota para Lucía Fernández"),
      ).not.toHaveFocus();

      await user.click(toggle);
      expect(toggle).toBeChecked();
      expect(screen.getByLabelText("Nota para Lucía Fernández")).toHaveFocus();
    });

    it("envía la nota con la sesión", async () => {
      const user = userEvent.setup();
      const action = renderForm();

      await user.click(screen.getByText("Sparring"));
      await user.click(screen.getByRole("switch", { name: /Añadir nota/ }));
      await user.type(
        screen.getByLabelText("Nota para Lucía Fernández"),
        "Estira al acabar",
      );
      await user.click(screen.getByRole("button", { name: "Guardar sesión" }));

      await vi.waitFor(() => expect(action).toHaveBeenCalledOnce());
      const formData = action.mock.calls[0][1];
      expect(formData.get("addNote")).toBe("on");
      expect(formData.get("note")).toBe("Estira al acabar");
    });

    it("sin el interruptor, no envía «addNote»", async () => {
      const user = userEvent.setup();
      const action = renderForm();

      await user.click(screen.getByText("Sparring"));
      await user.click(screen.getByRole("button", { name: "Guardar sesión" }));

      await vi.waitFor(() => expect(action).toHaveBeenCalledOnce());
      expect(action.mock.calls[0][1].has("addNote")).toBe(false);
    });

    it("se guarda en el borrador", async () => {
      const user = userEvent.setup();
      renderForm();

      await user.click(screen.getByRole("switch", { name: /Añadir nota/ }));
      await user.type(
        screen.getByLabelText("Nota para Lucía Fernández"),
        "Estira",
      );
      expect(storedDraft().values).toMatchObject({
        addNote: true,
        note: "Estira",
      });
    });
  });

  describe("borrador local", () => {
    it("guarda en el dispositivo lo que se escribe", async () => {
      const user = userEvent.setup();
      renderForm();

      expect(storedDraft()).toBeNull();
      expect(screen.queryByText("Borrador guardado")).toBeNull();
      await user.click(screen.getByText("Sparring"));
      await user.type(screen.getByLabelText("Qué mejorar"), "Guardia alta");

      expect(screen.getByText("Borrador guardado")).toBeInTheDocument();
      expect(storedDraft()).toEqual({
        version: 1,
        base: "s1",
        values: { ...defaults, type: "sparring", toImprove: "Guardia alta" },
      });
    });

    it("si se deja como al abrirlo, borra el borrador", async () => {
      const user = userEvent.setup();
      renderForm();

      await user.type(screen.getByLabelText("Qué mejorar"), "G");
      expect(storedDraft()).not.toBeNull();
      await user.clear(screen.getByLabelText("Qué mejorar"));
      expect(storedDraft()).toBeNull();
      expect(screen.queryByText("Borrador guardado")).toBeNull();
    });

    it("al volver, recupera lo que no se guardó y lo avisa", async () => {
      writeSessionDraft(draftKey, "s1", {
        ...defaults,
        date: "2026-12-04",
        duration: "other",
        durationCustom: "75",
        type: "physical",
        intensity: "8",
        wentWell: "Buen ritmo",
      });
      renderForm();

      expect(
        await screen.findByText(
          "Hemos recuperado lo que no llegaste a guardar.",
        ),
      ).toBeInTheDocument();
      expect(screen.getByLabelText("Fecha")).toHaveValue("2026-12-04");
      expect(screen.getByRole("radio", { name: "Otra" })).toBeChecked();
      expect(screen.getByLabelText("Duración en minutos")).toHaveValue(75);
      expect(screen.getByLabelText("Duración en minutos")).not.toHaveFocus();
      expect(screen.getByRole("radio", { name: "Físico" })).toBeChecked();
      expect(screen.getByRole("radio", { name: "8" })).toBeChecked();
      expect(screen.getByLabelText("Qué se está haciendo bien")).toHaveValue(
        "Buen ritmo",
      );
    });

    it("lo recuperado se envía como lo demás", async () => {
      const user = userEvent.setup();
      writeSessionDraft(draftKey, "s1", { ...defaults, type: "sparring" });
      const action = renderForm();

      await screen.findByText("Hemos recuperado lo que no llegaste a guardar.");
      await user.click(screen.getByRole("button", { name: "Guardar sesión" }));

      await vi.waitFor(() => expect(action).toHaveBeenCalledOnce());
      expect(action.mock.calls[0][1].get("type")).toBe("sparring");
    });

    it("Descartar vuelve al formulario vacío y borra el borrador", async () => {
      const user = userEvent.setup();
      writeSessionDraft(draftKey, "s1", { ...defaults, type: "sparring" });
      renderForm();

      await user.click(
        await screen.findByRole("button", { name: "Descartar" }),
      );

      expect(screen.getByRole("radio", { name: "Sparring" })).not.toBeChecked();
      expect(
        screen.queryByText("Hemos recuperado lo que no llegaste a guardar."),
      ).toBeNull();
      expect(storedDraft()).toBeNull();
    });

    it("si desde entonces se ha guardado una sesión, lo descarta", () => {
      writeSessionDraft(draftKey, "s0", { ...defaults, type: "sparring" });
      renderForm();

      expect(screen.getByRole("radio", { name: "Sparring" })).not.toBeChecked();
      expect(
        screen.queryByText("Hemos recuperado lo que no llegaste a guardar."),
      ).toBeNull();
      expect(storedDraft()).toBeNull();
    });

    it("cerrar sin guardar borra el borrador", async () => {
      const user = userEvent.setup();
      renderForm();

      await user.click(screen.getByText("Sparring"));
      expect(storedDraft()).not.toBeNull();
      await user.click(
        screen.getByRole("link", { name: "Cerrar sin guardar" }),
      );
      expect(storedDraft()).toBeNull();
    });
  });
});

describe("SessionForm al editar", () => {
  function renderEdit(
    action = vi.fn<(state: object, formData: FormData) => Promise<object>>(
      async () => ({}),
    ),
    note: Pick<SessionFormValues, "addNote" | "note"> = {
      addNote: false,
      note: "",
    },
  ) {
    render(
      <NextIntlClientProvider locale="es" messages={es}>
        <SessionForm
          mode="edit"
          clientName="Lucía Fernández"
          today="2026-12-05"
          defaultValues={{
            ...defaults,
            date: "2026-12-01",
            duration: "other",
            durationCustom: "75",
            type: "sparring",
            intensity: "8",
            objective: "Asaltos",
            ...note,
          }}
          lastDurationMin={null}
          closeHref="/clients/c1/sessions/s1"
          action={action}
        />
      </NextIntlClientProvider>,
    );
    return action;
  }

  it("abre con los datos de la sesión y sin «Última»", () => {
    renderEdit();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Editar sesión de Lucía Fernández",
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Fecha")).toHaveValue("2026-12-01");
    expect(screen.getByRole("radio", { name: "Otra" })).toBeChecked();
    expect(screen.getByLabelText("Duración en minutos")).toHaveValue(75);
    expect(screen.getByRole("radio", { name: "Sparring" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "8" })).toBeChecked();
    expect(screen.getByLabelText("Objetivo de la sesión")).toHaveValue(
      "Asaltos",
    );
    expect(screen.queryByText(/Última:/)).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Cerrar sin guardar" }),
    ).toHaveAttribute("href", "/es/clients/c1/sessions/s1");
  });

  it("no guarda borrador en el dispositivo", async () => {
    renderEdit();

    await userEvent.type(screen.getByLabelText("Qué mejorar"), "Guardia");
    expect(localStorage.length).toBe(0);
    expect(screen.queryByText("Borrador guardado")).not.toBeInTheDocument();
  });

  it("envía los cambios con «Guardar cambios»", async () => {
    const action = renderEdit();

    await userEvent.click(screen.getByText("Técnica"));
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar cambios" }),
    );

    expect(action).toHaveBeenCalledOnce();
    const formData = action.mock.calls[0][1];
    expect(formData.get("type")).toBe("technique");
    expect(formData.get("durationCustom")).toBe("75");
  });

  it("abre con su nota y el interruptor encendido", () => {
    renderEdit(undefined, { addNote: true, note: "Estira al acabar" });

    expect(screen.getByRole("switch", { name: /Añadir nota/ })).toBeChecked();
    expect(screen.getByLabelText("Nota para Lucía Fernández")).toHaveValue(
      "Estira al acabar",
    );
  });

  it("apagar el interruptor envía la sesión sin nota", async () => {
    const action = renderEdit(undefined, {
      addNote: true,
      note: "Estira al acabar",
    });

    await userEvent.click(screen.getByRole("switch", { name: /Añadir nota/ }));
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar cambios" }),
    );

    expect(action).toHaveBeenCalledOnce();
    expect(action.mock.calls[0][1].has("addNote")).toBe(false);
  });

  it("si la sesión ya no existe, lo dice", async () => {
    renderEdit(vi.fn(async () => ({ error: "notFound" })));

    await userEvent.click(
      screen.getByRole("button", { name: "Guardar cambios" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Esta sesión ya no existe.",
    );
  });
});
