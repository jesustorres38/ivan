import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

type Row = Database["public"]["Tables"]["invitations"]["Row"];
type Filter = (row: Row) => boolean;
type Result = { data: unknown; error: { message: string } | null };

/**
 * Tabla `invitations` en memoria, solo para tests. Entiende las consultas que hace el servicio
 * (select, insert, update, eq, is, gt, single, maybeSingle) e imita las restricciones de la base
 * de datos que importan aquí: hash único y un solo enlace pendiente por tipo y persona.
 */
export function createFakeDb(initial: Row[] = []) {
  const rows: Row[] = initial.map((row) => ({ ...row }));
  let nextId = rows.length + 1;
  let failNext: string | null = null;

  class Query implements PromiseLike<Result> {
    private op: "select" | "insert" | "update" = "select";
    private values: Partial<Row> = {};
    private filters: Filter[] = [];
    private returns = false;
    private columns = "*";
    private mode: "many" | "single" | "maybeSingle" = "many";

    select(columns = "*") {
      this.columns = columns;
      if (this.op !== "select") this.returns = true;
      return this;
    }
    insert(values: Partial<Row>) {
      this.op = "insert";
      this.values = values;
      return this;
    }
    update(values: Partial<Row>) {
      this.op = "update";
      this.values = values;
      return this;
    }
    eq(column: keyof Row, value: unknown) {
      this.filters.push((row) => row[column] === value);
      return this;
    }
    is(column: keyof Row, value: null) {
      this.filters.push((row) => row[column] === value);
      return this;
    }
    gt(column: keyof Row, value: string) {
      this.filters.push(
        (row) => new Date(row[column] as string) > new Date(value),
      );
      return this;
    }
    single() {
      this.mode = "single";
      return this;
    }
    maybeSingle() {
      this.mode = "maybeSingle";
      return this;
    }

    then<T1 = Result, T2 = never>(
      onFulfilled?: ((value: Result) => T1 | PromiseLike<T1>) | null,
      onRejected?: ((reason: unknown) => T2 | PromiseLike<T2>) | null,
    ): PromiseLike<T1 | T2> {
      return Promise.resolve(this.run()).then(onFulfilled, onRejected);
    }

    private run(): Result {
      if (failNext) {
        const message = failNext;
        failNext = null;
        return { data: null, error: { message } };
      }

      let affected: Row[];
      if (this.op === "insert") {
        const row: Row = {
          id: `link-${nextId++}`,
          client_id: null,
          user_id: null,
          status: "pending",
          used_at: null,
          created_at: new Date().toISOString(),
          ...this.values,
        } as Row;
        const violation = constraintViolation(row);
        if (violation) return { data: null, error: { message: violation } };
        rows.push(row);
        affected = [row];
      } else {
        affected = rows.filter((row) => this.filters.every((f) => f(row)));
        if (this.op === "update") {
          for (const row of affected) Object.assign(row, this.values);
        }
      }

      if (this.op !== "select" && !this.returns) {
        return { data: null, error: null };
      }
      const data = affected.map((row) => pick(row, this.columns));
      if (this.mode === "many") return { data, error: null };
      if (data.length > 1) {
        return { data: null, error: { message: "más de una fila" } };
      }
      if (data.length === 0 && this.mode === "single") {
        return { data: null, error: { message: "ninguna fila" } };
      }
      return { data: data[0] ?? null, error: null };
    }
  }

  function constraintViolation(row: Row): string | null {
    if (rows.some((other) => other.token_hash === row.token_hash)) {
      return "token_hash duplicado";
    }
    if (!/^[0-9a-f]{64}$/.test(row.token_hash)) return "token_hash no válido";
    const samePending = rows.some(
      (other) =>
        other.status === "pending" &&
        other.type === row.type &&
        (row.user_id
          ? other.user_id === row.user_id
          : other.user_id === null && other.client_id === row.client_id),
    );
    return samePending ? "ya hay un enlace pendiente" : null;
  }

  function pick(row: Row, columns: string) {
    if (columns === "*") return { ...row };
    return Object.fromEntries(
      columns.split(",").map((c) => {
        const key = c.trim() as keyof Row;
        return [key, row[key]];
      }),
    );
  }

  const db = { from: () => new Query() };

  return {
    db: db as unknown as SupabaseClient<Database>,
    rows,
    /** Hace fallar la siguiente consulta, como si se cayera la red. */
    failNextQuery(message = "error de red") {
      failNext = message;
    },
  };
}
