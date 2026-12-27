import { DocumentStatus, EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { documentAuditLogs, recipients } from "../../../../db/schema/index";
import { seedBlankDocument } from "../../../../db/seed/documents";
import { seedTeamForOwner, seedTeamMember } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, callFateBatchAs, refusalCodeOf } from "../call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const NO_RECORD = { ok: true, data: null };

const teamAnalytics = (
  estateId: number,
  extraArgs: { userId?: number; userEmail?: string } = {},
) => ({
  kind: "query" as const,
  name: "teamAnalytics",
  args: {
    range: "30d",
    timezone: "UTC",
    estateId,
    ...extraArgs,
  },
  select: ["id", "overview", "documentsOverTime", "statusBreakdown", "memberActivity"],
});

/** A team with one sent document, and a second team of the same owner. */
const seedAnalytics = async () => {
  const { user: owner, team: siblingTeam } = await seedUser();
  const team = await seedTeamForOwner({ ownerUserId: owner.id });
  const agent = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.AGENT });
  const { user: recipient } = await seedUser();
  const { user: outsider, team: outsiderTeam } = await seedUser();

  const document = await seedBlankDocument(agent, team.id, {
    createDocumentOptions: {
      status: DocumentStatus.PENDING,
    },
  });

  await db.insert(documentAuditLogs).values({
    envelopeId: document.id,
    type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENT,
    createdAt: new Date(),
    data: {},
  });
  await db.insert(recipients).values({
    envelopeId: document.id,
    email: recipient.email,
    name: "Recipient",
    token: `token-${document.id}`,
    signingOrder: 1,
  });

  return {
    owner,
    siblingTeam,
    team,
    agent,
    recipient,
    outsider,
    outsiderTeam,
  };
};

describe("teamAnalytics", () => {
  it("shows a team's analytics to its admins only", async () => {
    const { owner, agent, team } = await seedAnalytics();
    const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

    expect(await callFateAs(owner.id, teamAnalytics(team.id))).toMatchObject({
      ok: true,
      data: { memberActivity: expect.stringContaining(agent.email) },
    });

    for (const viewer of [agent, council]) {
      expect(refusalCodeOf(await callFateAs(viewer.id, teamAnalytics(team.id)))).toBe(
        "UNAUTHORIZED",
      );
    }
  });

  it("refuses a signed-out caller", async () => {
    const { team } = await seedAnalytics();

    expect(await callFateAs(null, teamAnalytics(team.id))).toMatchObject({
      ok: false,
      error: { code: "UNAUTHORIZED" },
    });
  });

  it("answers an admin of another team as if the team didn't exist", async () => {
    const { team, siblingTeam, recipient, outsider } = await seedAnalytics();

    const callers = {
      outsider,
      recipient,
      "admin of the owner's other team": await seedTeamMember({
        estateId: siblingTeam.id,
        isAdmin: true,
      }),
    };

    for (const [name, { id }] of Object.entries(callers)) {
      expect(await callFateAs(id, teamAnalytics(team.id)), name).toEqual(NO_RECORD);
    }

    expect(await callFateAs(outsider.id, teamAnalytics(2_147_483_647))).toEqual(NO_RECORD);
  });

  it("ignores another user's identity sent in the arguments", async () => {
    const { team, owner, outsider } = await seedAnalytics();

    expect(
      await callFateAs(
        outsider.id,
        teamAnalytics(team.id, { userId: owner.id, userEmail: owner.email }),
      ),
    ).toEqual(NO_RECORD);
  });

  it("answers nothing for the team when batched with an allowed read", async () => {
    const { team, outsider, outsiderTeam } = await seedAnalytics();

    expect(
      await callFateBatchAs(outsider.id, [teamAnalytics(outsiderTeam.id), teamAnalytics(team.id)]),
    ).toEqual([
      { ok: true, data: expect.objectContaining({ overview: expect.any(String) }) },
      NO_RECORD,
    ]);
  });
});
