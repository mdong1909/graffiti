import {
  DocumentSigningOrder,
  SigningStatus,
  EstateMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { documentMetas, recipients, estateEmails } from "../../../../db/schema/index";
import { seedPendingDocument } from "../../../../db/seed/documents";
import { seedTeamMember } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { findSigningProgress } from "./find-signing-progress.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const seedRequest = async () => {
  const { user: owner, team } = await seedUser();
  const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });
  const envelope = await seedPendingDocument(owner, team.id, ["vendor@example.test", council]);

  const find = async (userId: number, canSend = false) =>
    (
      await findSigningProgress({
        envelopeIds: [envelope.id],
        estateId: team.id,
        viewer: {
          id: userId,
          canSend,
        },
      })
    ).get(envelope.id);

  const answer = async (email: string, signingStatus: SigningStatus) =>
    await db
      .update(recipients)
      .set({
        signingStatus,
      })
      .where(and(eq(recipients.envelopeId, envelope.id), eq(recipients.email, email)));

  return { owner, council, envelope, team, find, answer };
};

describe("findSigningProgress", () => {
  it("follows a linked account instead of whoever now holds the email", async () => {
    const { owner, council, find, envelope } = await seedRequest();
    await db
      .update(recipients)
      .set({
        userId: owner.id,
      })
      .where(and(eq(recipients.envelopeId, envelope.id), eq(recipients.email, council.email)));
    expect((await find(owner.id))?.isYourTurn).toBe(true);
    expect((await find(council.id))?.isYourTurn).toBe(false);
  });

  it("says it's a signer's turn until they sign, and never anyone else's", async () => {
    const { owner, council, find, answer } = await seedRequest();

    expect(await find(council.id)).toEqual({ signedCount: 0, signerCount: 2, isYourTurn: true });
    expect((await find(owner.id))?.isYourTurn).toBe(false);

    await answer(council.email, SigningStatus.SIGNED);

    expect(await find(council.id)).toEqual({ signedCount: 1, signerCount: 2, isYourTurn: false });
  });

  it("counts what the estate's own email was asked to sign, only for people who can send", async () => {
    const { owner, team, find } = await seedRequest();

    await db.insert(estateEmails).values({
      estateId: team.id,
      name: "Estate Example",
      email: "vendor@example.test",
    });

    expect((await find(owner.id, true))?.isYourTurn).toBe(true);
    expect((await find(owner.id))?.isYourTurn).toBe(false);
  });

  it("waits for whoever signs before them when there is an order", async () => {
    const { council, envelope, find, answer } = await seedRequest();

    await db
      .update(documentMetas)
      .set({
        signingOrder: DocumentSigningOrder.SEQUENTIAL,
      })
      .where(eq(documentMetas.id, envelope.documentMetaId));

    expect((await find(council.id))?.isYourTurn).toBe(false);

    await answer("vendor@example.test", SigningStatus.SIGNED);

    expect((await find(council.id))?.isYourTurn).toBe(true);
  });

  it("isn't their turn once their time to sign has run out", async () => {
    const { council, envelope, find } = await seedRequest();

    await db
      .update(recipients)
      .set({
        expiresAt: new Date("2020-01-01"),
      })
      .where(eq(recipients.envelopeId, envelope.id));

    expect((await find(council.id))?.isYourTurn).toBe(false);
  });
});
