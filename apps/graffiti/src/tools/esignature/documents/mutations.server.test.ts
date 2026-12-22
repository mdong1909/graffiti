import {
  DocumentSigningOrder,
  DocumentStatus,
  TeamMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { documentMetas, envelopes } from "../../../../db/schema/index";
import { seedBlankDocument } from "../../../../db/seed/documents";
import { seedTeamMember } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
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

const findEnvelope = async (id: string) =>
  await db.query.envelopes.findFirst({
    where: eq(envelopes.id, id),
  });

const deleteEnvelope = async (userId: number, teamId: number, envelopeId: string) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelope.delete",
    input: {
      teamId,
      id: `${teamId}:${envelopeId}`,
    },
    select: ["id"],
  });

const cancelEnvelope = async (userId: number, teamId: number, envelopeId: string) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelope.cancel",
    input: {
      teamId,
      envelopeId,
      reason: "Wrong terms",
    },
    select: ["id"],
  });

const renameEnvelope = async (userId: number, teamId: number, envelopeId: string) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelope.update",
    input: {
      teamId,
      envelopeId,
      data: {
        title: "Taken over",
      },
    },
    select: ["id"],
  });

describe("envelope.delete", () => {
  it("refuses a council member, but not an agent who didn't create it", async () => {
    const { team, id } = await seedDocument(DocumentStatus.DRAFT);
    const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });
    const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });

    expect(refusalCodeOf(await deleteEnvelope(council.id, team.id, id))).toBe("UNAUTHORIZED");
    expect(await findEnvelope(id)).toBeDefined();

    expect(await deleteEnvelope(agent.id, team.id, id)).toMatchObject({ ok: true });
    expect(await findEnvelope(id)).toBeUndefined();
  });
});

describe("envelope.cancel", () => {
  it("refuses a council member, but not an agent who didn't create it", async () => {
    const { team, id } = await seedDocument(DocumentStatus.PENDING);
    const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });
    const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });

    expect(refusalCodeOf(await cancelEnvelope(council.id, team.id, id))).toBe("UNAUTHORIZED");
    expect(await findEnvelope(id)).toMatchObject({ status: DocumentStatus.PENDING });

    expect(await cancelEnvelope(agent.id, team.id, id)).toMatchObject({ ok: true });
    expect(await findEnvelope(id)).toMatchObject({ status: DocumentStatus.CANCELLED });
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
        teamId: team.id,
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

    for (const teamId of [team.id, outsiderTeam.id]) {
      expect(refusalCodeOf(await deleteEnvelope(outsider.id, teamId, id))).toBe("UNAUTHORIZED");
      expect((await cancelEnvelope(outsider.id, teamId, id)).ok).toBe(false);
      expect((await renameEnvelope(outsider.id, teamId, id)).ok).toBe(false);
    }

    expect(await findEnvelope(id)).toEqual(before);
  });
});
