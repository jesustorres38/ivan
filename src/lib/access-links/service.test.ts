// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createFakeDb } from "./fake-db";
import {
  AccessLinkError,
  consumeAccessLink,
  createAccessLink,
  findAccessLink,
  releaseAccessLink,
  revokeAccessLink,
} from "./service";
import { hashToken } from "./token";

vi.mock("server-only", () => ({}));

const now = new Date("2026-12-04T10:00:00Z");
const HOUR_MS = 60 * 60 * 1000;
const later = (ms: number) => new Date(now.getTime() + ms);

const clientInvite = {
  type: "invite",
  email: "lucia@ivanbcn.test",
  clientId: "client-1",
} as const;
const clientRecovery = {
  type: "recovery",
  email: "lucia@ivanbcn.test",
  clientId: "client-1",
  userId: "user-1",
} as const;
const trainerInvite = {
  type: "invite",
  email: "marta@ivanbcn.test",
  userId: "trainer-1",
} as const;

let fake: ReturnType<typeof createFakeDb>;

beforeEach(() => {
  fake = createFakeDb();
});

describe("createAccessLink", () => {
  it("guarda solo el hash del token, nunca el token", async () => {
    const { token } = await createAccessLink(fake.db, clientInvite, now);

    expect(fake.rows).toHaveLength(1);
    expect(fake.rows[0].token_hash).toBe(hashToken(token));
    expect(JSON.stringify(fake.rows)).not.toContain(token);
  });

  it("la invitación caduca a los 7 días", async () => {
    const link = await createAccessLink(fake.db, clientInvite, now);

    expect(link.expiresAt).toEqual(later(7 * 24 * HOUR_MS));
  });

  it("la recuperación caduca a las 24 horas", async () => {
    const link = await createAccessLink(fake.db, clientRecovery, now);

    expect(link.expiresAt).toEqual(later(24 * HOUR_MS));
  });

  it("guarda a quién es el enlace", async () => {
    await createAccessLink(fake.db, clientRecovery, now);

    expect(fake.rows[0]).toMatchObject({
      type: "recovery",
      email: "lucia@ivanbcn.test",
      client_id: "client-1",
      user_id: "user-1",
      status: "pending",
    });
  });

  it("al regenerar la invitación de un cliente, la anterior deja de valer", async () => {
    const first = await createAccessLink(fake.db, clientInvite, now);
    const second = await createAccessLink(fake.db, clientInvite, now);

    expect(second.token).not.toBe(first.token);
    expect(await findAccessLink(fake.db, first.token, now)).toEqual({
      state: "revoked",
    });
    expect((await findAccessLink(fake.db, second.token, now)).state).toBe(
      "valid",
    );
  });

  it("al regenerar el enlace de una cuenta, el anterior deja de valer", async () => {
    const first = await createAccessLink(fake.db, trainerInvite, now);
    await createAccessLink(fake.db, trainerInvite, now);

    expect((await findAccessLink(fake.db, first.token, now)).state).toBe(
      "revoked",
    );
  });

  it("no toca los enlaces de otro tipo ni de otra persona", async () => {
    const recovery = await createAccessLink(fake.db, clientRecovery, now);
    const other = await createAccessLink(
      fake.db,
      { ...clientInvite, clientId: "client-2" },
      now,
    );
    await createAccessLink(fake.db, clientInvite, now);

    expect((await findAccessLink(fake.db, recovery.token, now)).state).toBe(
      "valid",
    );
    expect((await findAccessLink(fake.db, other.token, now)).state).toBe(
      "valid",
    );
  });

  it("exige un cliente o una cuenta", async () => {
    await expect(
      createAccessLink(fake.db, { type: "invite", email: "a@b.test" }, now),
    ).rejects.toThrow(AccessLinkError);
    expect(fake.rows).toHaveLength(0);
  });

  it("falla con un error propio si la base de datos falla", async () => {
    fake.failNextQuery();

    await expect(createAccessLink(fake.db, clientInvite, now)).rejects.toThrow(
      AccessLinkError,
    );
  });
});

describe("findAccessLink", () => {
  it("devuelve los datos de un enlace válido, sin el hash", async () => {
    const { id, token } = await createAccessLink(fake.db, clientRecovery, now);

    expect(await findAccessLink(fake.db, token, now)).toEqual({
      state: "valid",
      link: {
        id,
        type: "recovery",
        email: "lucia@ivanbcn.test",
        clientId: "client-1",
        userId: "user-1",
        expiresAt: later(24 * HOUR_MS),
      },
    });
  });

  it("no gasta el enlace", async () => {
    const { token } = await createAccessLink(fake.db, clientInvite, now);
    await findAccessLink(fake.db, token, now);

    expect((await findAccessLink(fake.db, token, now)).state).toBe("valid");
  });

  it("un token que no existe no es válido", async () => {
    await createAccessLink(fake.db, clientInvite, now);

    expect(await findAccessLink(fake.db, "x".repeat(43), now)).toEqual({
      state: "invalid",
    });
  });

  it("un token mal formado no es válido y ni siquiera se consulta", async () => {
    fake.failNextQuery();

    expect(await findAccessLink(fake.db, "../../etc", now)).toEqual({
      state: "invalid",
    });
  });

  it("la invitación caduca a los 7 días", async () => {
    const { token } = await createAccessLink(fake.db, clientInvite, now);

    expect(
      (await findAccessLink(fake.db, token, later(7 * 24 * HOUR_MS - 1))).state,
    ).toBe("valid");
    expect(
      await findAccessLink(fake.db, token, later(7 * 24 * HOUR_MS)),
    ).toEqual({ state: "expired" });
  });

  it("la recuperación caduca a las 24 horas", async () => {
    const { token } = await createAccessLink(fake.db, clientRecovery, now);

    expect(
      (await findAccessLink(fake.db, token, later(24 * HOUR_MS - 1))).state,
    ).toBe("valid");
    expect(await findAccessLink(fake.db, token, later(24 * HOUR_MS))).toEqual({
      state: "expired",
    });
  });
});

describe("consumeAccessLink", () => {
  it("gasta un enlace válido y lo marca como usado", async () => {
    const { id, token } = await createAccessLink(fake.db, clientInvite, now);
    const usedAt = later(HOUR_MS);

    const result = await consumeAccessLink(fake.db, token, usedAt);

    expect(result).toMatchObject({ state: "valid", link: { id } });
    expect(fake.rows[0]).toMatchObject({
      status: "used",
      used_at: usedAt.toISOString(),
    });
  });

  it("solo sirve una vez", async () => {
    const { token } = await createAccessLink(fake.db, clientInvite, now);
    await consumeAccessLink(fake.db, token, now);

    expect(await consumeAccessLink(fake.db, token, now)).toEqual({
      state: "used",
    });
  });

  it("si se usa dos veces a la vez, solo una lo consigue", async () => {
    const { token } = await createAccessLink(fake.db, clientInvite, now);

    const results = await Promise.all([
      consumeAccessLink(fake.db, token, now),
      consumeAccessLink(fake.db, token, now),
    ]);

    expect(results.map((r) => r.state).sort()).toEqual(["used", "valid"]);
  });

  it("no gasta un enlace caducado", async () => {
    const { token } = await createAccessLink(fake.db, clientRecovery, now);

    expect(
      await consumeAccessLink(fake.db, token, later(25 * HOUR_MS)),
    ).toEqual({ state: "expired" });
    expect(fake.rows[0]).toMatchObject({ status: "pending", used_at: null });
  });

  it("no gasta un enlace revocado", async () => {
    const { id, token } = await createAccessLink(fake.db, clientInvite, now);
    await revokeAccessLink(fake.db, id);

    expect(await consumeAccessLink(fake.db, token, now)).toEqual({
      state: "revoked",
    });
  });

  it("un token que no existe no es válido", async () => {
    expect(await consumeAccessLink(fake.db, "x".repeat(43), now)).toEqual({
      state: "invalid",
    });
  });

  it("falla con un error propio si la base de datos falla", async () => {
    const { token } = await createAccessLink(fake.db, clientInvite, now);
    fake.failNextQuery();

    await expect(consumeAccessLink(fake.db, token, now)).rejects.toThrow(
      AccessLinkError,
    );
    expect(fake.rows[0].status).toBe("pending");
  });
});

describe("revokeAccessLink", () => {
  it("revoca un enlace pendiente", async () => {
    const { id, token } = await createAccessLink(fake.db, clientInvite, now);

    expect(await revokeAccessLink(fake.db, id)).toBe(true);
    expect(await findAccessLink(fake.db, token, now)).toEqual({
      state: "revoked",
    });
  });

  it("no revoca un enlace ya usado", async () => {
    const { id, token } = await createAccessLink(fake.db, clientInvite, now);
    await consumeAccessLink(fake.db, token, now);

    expect(await revokeAccessLink(fake.db, id)).toBe(false);
    expect(fake.rows[0].status).toBe("used");
  });

  it("devuelve false si el enlace no existe", async () => {
    expect(await revokeAccessLink(fake.db, "no-existe")).toBe(false);
  });
});

describe("releaseAccessLink", () => {
  it("devuelve a pendiente un enlace recién gastado", async () => {
    const { id, token } = await createAccessLink(fake.db, clientInvite, now);
    await consumeAccessLink(fake.db, token, now);

    await releaseAccessLink(fake.db, id);

    expect(fake.rows[0]).toMatchObject({ status: "pending", used_at: null });
    expect((await findAccessLink(fake.db, token, now)).state).toBe("valid");
  });

  it("no resucita un enlace revocado", async () => {
    const { id, token } = await createAccessLink(fake.db, clientInvite, now);
    await revokeAccessLink(fake.db, id);

    await releaseAccessLink(fake.db, id);

    expect((await findAccessLink(fake.db, token, now)).state).toBe("revoked");
  });
});
