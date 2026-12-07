import { MessageSquareText } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import type { SessionDetail } from "@/lib/sessions/save";

type Props = {
  session: SessionDetail;
  /** Título de cada nota: el entrenador ve que la lee el cliente; el cliente, que es de su entrenador. */
  noteTitle: string;
};

/**
 * Lo que se ve de una sesión (diseño: docs/designs/07-detalle-de-sesion): tipo, duración e
 * intensidad, los textos y sus notas. Lo comparten el detalle del entrenador y el del cliente, que
 * solo cambian la cabecera y los botones.
 */
export async function SessionDetailBody({ session, noteTitle }: Props) {
  const [t, tType] = await Promise.all([
    getTranslations("SessionDetail"),
    getTranslations("SessionType"),
  ]);

  const texts = (
    [
      ["objective", session.objective],
      ["toImprove", session.toImprove],
      ["wentWell", session.wentWell],
    ] as const
  ).filter(([, value]) => value);

  return (
    <>
      <dl className="grid grid-cols-3 gap-2">
        <Fact label={t("type")}>
          <span className="text-title-md text-primary">
            {tType(session.type)}
          </span>
        </Fact>
        <Fact label={t("duration")}>
          {t("minutes", { minutes: session.durationMin })}
        </Fact>
        <Fact label={t("intensity")}>
          {session.intensity === null
            ? t("intensityNone")
            : t("intensityValue", { value: session.intensity })}
        </Fact>
      </dl>

      {texts.length > 0 ? (
        <dl className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card px-4">
          {texts.map(([field, value]) => (
            <div key={field} className="flex flex-col gap-1 py-3">
              <dt className="text-label-md text-muted-foreground">
                {t(field)}
              </dt>
              <dd className="whitespace-pre-line">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="rounded-lg border border-border bg-card px-4 py-6 text-center text-muted-foreground">
          {t("noTexts")}
        </p>
      )}

      {session.notes.map((note) => (
        <section
          key={note.id}
          aria-label={noteTitle}
          className="flex flex-col gap-2 rounded-lg border border-border bg-muted p-4"
        >
          <h2 className="flex items-center gap-1.5 text-label-md text-primary">
            <MessageSquareText aria-hidden="true" className="size-4" />
            {noteTitle}
          </h2>
          <p className="whitespace-pre-line">{note.body}</p>
        </section>
      ))}
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border bg-card p-3">
      <dt className="text-label-sm text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
