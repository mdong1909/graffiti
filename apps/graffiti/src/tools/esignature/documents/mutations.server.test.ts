import {
  DocumentDistributionMethod,
  DocumentSigningOrder,
  DocumentStatus,
  IssueStatus,
  SendStatus,
  EstateMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { documentMetas, envelopes, issues, recipients } from "../../../../db/schema/index";
import { seedBlankDocument } from "../../../../db/seed/documents";
import { seedTeamMember } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import {
  assertAccepted,
  seedEditorDocument,
  sendDocument,
  signatureAt,
} from "../testing/editor-document.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
let emailsTo: ReturnType<typeof runJobsInProcess>["emailsTo"];

beforeAll(async () => {
  testDb = await createTestDb();
  ({ emailsTo } = runJobsInProcess({ hold: ["internal.seal-document"] }));
});

afterAll(async () => {
  await testDb.dispose();
});

const seedDocument = async (status: DocumentStatus) => {
  const { user: owner, team } = await seedUser();
  const { id } = await seedBlankDocument(owner, team.id, {
    createDocumentOptions: {
      status,
    },
  });

  return { team, id };
};

const DAY = 24 * 60 * 60 * 1000;

const daysUntil = (date: Date | null) => (assertFound(date, "date").getTime() - Date.now()) / DAY;

const findRecipient = async (id: number) =>
  assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, id),
    }),
    "recipient",
  );

const findEnvelope = async (id: string) =>
  await db.query.envelopes.findFirst({
    where: eq(envelopes.id, id),
    with: {
      documentMeta: true,
    },
  });

const deleteEnvelope = async (userId: number, estateId: number, envelopeId: string) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelope.delete",
    input: {
      estateId,
      id: `${estateId}:${envelopeId}`,
    },
    select: ["id"],
  });

const cancelEnvelope = async (userId: number, estateId: number, envelopeId: string) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelope.cancel",
    input: {
      estateId,
      envelopeId,
      reason: "Wrong terms",
    },
    select: ["id"],
  });

const renameEnvelope = async (userId: number, estateId: number, envelopeId: string) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelope.update",
    input: {
      estateId,
      envelopeId,
      data: {
        title: "Taken over",
      },
    },
    select: ["id"],
  });

describe("envelope.delete", () => {
  it.each([EstateMemberRole.AGENT, EstateMemberRole.COUNCIL])(
    "allows a %s who did not create it",
    async (role) => {
      const { team, id } = await seedDocument(DocumentStatus.DRAFT);
      const member = await seedTeamMember({ estateId: team.id, role });

      expect(await deleteEnvelope(member.id, team.id, id)).toMatchObject({ ok: true });
      expect(await findEnvelope(id)).toBeUndefined();
    },
  );
});

describe("envelope.cancel", () => {
  it.each([EstateMemberRole.AGENT, EstateMemberRole.COUNCIL])(
    "allows a %s who did not create it",
    async (role) => {
      const { team, id } = await seedDocument(DocumentStatus.PENDING);
      const member = await seedTeamMember({ estateId: team.id, role });

      expect(await cancelEnvelope(member.id, team.id, id)).toMatchObject({ ok: true });
      expect(await findEnvelope(id)).toMatchObject({ status: DocumentStatus.CANCELLED });
    },
  );
});

describe("envelope.distribute", () => {
  it("emails each signer a link that works for 30 days", async () => {
    const document = await seedEditorDocument();
    const [signer] = document.signers;

    assertAccepted(await sendDocument(document));

    const sent = await findRecipient(signer.id);

    expect(sent.sendStatus).toBe(SendStatus.SENT);
    expect(daysUntil(sent.expiresAt)).toBeCloseTo(30, 2);
    expect(emailsTo(signer.email)).toHaveLength(1);
  });

  it("opens one issue for the document", async () => {
    const document = await seedEditorDocument();

    assertAccepted(await sendDocument(document));

    expect(
      await db.query.issues.findMany({
        where: eq(issues.estateId, document.team.id),
      }),
    ).toMatchObject([{ status: IssueStatus.DOING, createdById: document.owner.id }]);
  });

  it("emails nobody when the sender shares the links themselves", async () => {
    const document = await seedEditorDocument();
    const [signer] = document.signers;

    assertAccepted(
      await sendDocument(document, { distributionMethod: DocumentDistributionMethod.NONE }),
    );

    expect(await findEnvelope(document.envelopeId)).toMatchObject({
      status: DocumentStatus.PENDING,
      documentMeta: {
        distributionMethod: DocumentDistributionMethod.NONE,
      },
    });
    expect(daysUntil((await findRecipient(signer.id)).expiresAt)).toBeCloseTo(30, 2);
    expect(emailsTo(signer.email)).toEqual([]);
  });
});

describe("envelope.redistribute", () => {
  it("reminds only the signers picked, and gives them 30 more days", async () => {
    const document = await seedEditorDocument([[signatureAt(5)], [signatureAt(15)]]);
    const [picked, other] = document.signers;
    const tomorrow = new Date(Date.now() + DAY);

    assertAccepted(await sendDocument(document));
    await db
      .update(recipients)
      .set({
        expiresAt: tomorrow,
      })
      .where(eq(recipients.envelopeId, document.envelopeId));

    assertAccepted(
      await callFateAs(document.owner.id, {
        kind: "mutation",
        name: "envelope.redistribute",
        input: {
          estateId: document.team.id,
          envelopeId: document.envelopeId,
          recipients: [picked.id],
        },
        select: ["id"],
      }),
    );

    expect(daysUntil((await findRecipient(picked.id)).expiresAt)).toBeCloseTo(30, 2);
    expect((await findRecipient(other.id)).expiresAt).toEqual(tomorrow);
    expect(emailsTo(picked.email).at(-1)?.subject).toMatch(/^Reminder: /);
    expect(emailsTo(other.email)).toHaveLength(1);
  });
});

describe("envelope.update", () => {
  it("saves a signing setting sent on its own", async () => {
    const { user: owner, team } = await seedUser();
    const { id, documentMetaId } = await seedBlankDocument(owner, team.id);

    const result = await callFateAs(owner.id, {
      kind: "mutation",
      name: "envelope.update",
      input: {
        estateId: team.id,
        envelopeId: id,
        meta: {
          signingOrder: DocumentSigningOrder.SEQUENTIAL,
        },
      },
      select: ["id"],
    });

    expect(result).toMatchObject({ ok: true });
    expect(
      await db.query.documentMetas.findFirst({
        where: eq(documentMetas.id, documentMetaId),
      }),
    ).toMatchObject({ signingOrder: DocumentSigningOrder.SEQUENTIAL });
  });
});

describe("envelope mutations", () => {
  it("refuse someone from another team, whichever team they name", async () => {
    const { team, id } = await seedDocument(DocumentStatus.PENDING);
    const { user: outsider, team: outsiderTeam } = await seedUser();
    const before = await findEnvelope(id);

    for (const estateId of [team.id, outsiderTeam.id]) {
      expect(refusalCodeOf(await deleteEnvelope(outsider.id, estateId, id))).toBe("UNAUTHORIZED");
      expect((await cancelEnvelope(outsider.id, estateId, id)).ok).toBe(false);
      expect((await renameEnvelope(outsider.id, estateId, id)).ok).toBe(false);
    }

    expect(await findEnvelope(id)).toEqual(before);
  });
});
