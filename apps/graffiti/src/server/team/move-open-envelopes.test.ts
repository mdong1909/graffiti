import { readFile } from "node:fs/promises";
import path from "node:path";

import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import {
  documentAuditLogs,
  documentMetas,
  envelopes,
  recipients,
  teamMembers,
  users,
} from "../../../db/schema/index";
import {
  seedBlankDocument,
  seedCompletedDocument,
  seedPendingDocument,
  seedPendingDocumentWithFullFields,
} from "../../../db/seed/documents";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../db/seed/users";
import { assertFound } from "../../../db/seed/utils";
import { createTestDb } from "../../../db/testing/test-db";
import { completeSigning } from "../../tools/esignature/testing/editor-document.server";
import { callFateAs, refusalCodeOf } from "../fate/call-fate-as";
import { runJobsInProcess } from "../jobs/run-jobs-in-process";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const seedLeaver = async () => {
  const { user: owner, team } = await seedUser();
  const leaver = await seedTeamMember({
    teamId: team.id,
    role: TeamMemberRole.AGENT,
    name: "Former Agent",
  });

  return {
    owner,
    team,
    leaver,
    draft: await seedBlankDocument(leaver, team.id),
    pending: await seedPendingDocument(leaver, team.id, [seedTestEmail()]),
    completed: await seedCompletedDocument(leaver, team.id, [seedTestEmail()]),
  };
};

const ban = async (userId: number) => {
  await db
    .update(users)
    .set({
      banned: true,
    })
    .where(eq(users.id, userId));
};

const joinedOn = async (userId: number, day: string) => {
  await db
    .update(teamMembers)
    .set({
      createdAt: new Date(day),
    })
    .where(eq(teamMembers.userId, userId));
};

const setReplyTo = async ({ documentMetaId }: { documentMetaId: string }, emailReplyTo: string) => {
  await db
    .update(documentMetas)
    .set({
      emailReplyTo,
    })
    .where(eq(documentMetas.id, documentMetaId));
};

const findEnvelope = async (envelopeId: string) =>
  assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
      with: {
        documentMeta: true,
      },
    }),
    "envelope",
  );

const findSenderChanges = async (envelopeId: string) =>
  await db.query.documentAuditLogs.findMany({
    where: and(
      eq(documentAuditLogs.envelopeId, envelopeId),
      eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENDER_CHANGED),
    ),
  });

const setDisabled = async (actorId: number, userId: number, isDisabled: boolean) =>
  await callFateAs(actorId, {
    kind: "mutation",
    name: isDisabled ? "adminUser.disable" : "adminUser.enable",
    input: {
      id: userId,
    },
    select: ["id"],
  });

const removeMember = async (actorId: number, teamId: number, userId: number) => {
  const member = assertFound(
    await db.query.teamMembers.findFirst({
      where: eq(teamMembers.userId, userId),
    }),
    "team member",
  );

  return await callFateAs(actorId, {
    kind: "mutation",
    name: "team.deleteMembers",
    input: {
      teamId,
      memberIds: [member.id],
    },
    select: ["id"],
  });
};

describe("moveOpenEnvelopes", () => {
  it.each([
    {
      name: "switched off",
      leave: async ({ owner, leaver }: Awaited<ReturnType<typeof seedLeaver>>) =>
        await setDisabled(owner.id, leaver.id, true),
    },
    {
      name: "removed",
      leave: async ({ owner, team, leaver }: Awaited<ReturnType<typeof seedLeaver>>) =>
        await removeMember(owner.id, team.id, leaver.id),
    },
  ])("gives the open documents of someone $name to the owner", async ({ leave }) => {
    const seeded = await seedLeaver();
    const { owner, leaver, draft, pending, completed } = seeded;

    await setReplyTo(pending, leaver.email.toUpperCase());
    await setReplyTo(draft, "office@test.graffiti.test");

    expect(await leave(seeded)).toMatchObject({ ok: true });

    expect(await findEnvelope(pending.id)).toMatchObject({
      userId: owner.id,
      documentMeta: {
        emailReplyTo: null,
      },
    });
    expect(await findEnvelope(draft.id)).toMatchObject({
      userId: owner.id,
      documentMeta: {
        emailReplyTo: "office@test.graffiti.test",
      },
    });
    expect((await findEnvelope(completed.id)).userId).toBe(leaver.id);

    expect(await findSenderChanges(pending.id)).toMatchObject([
      {
        userId: owner.id,
        data: {
          previousSenderName: "Former Agent",
          previousSenderEmail: leaver.email,
          senderEmail: owner.email,
        },
      },
    ]);
    expect(await findSenderChanges(completed.id)).toEqual([]);
  });

  it("falls back to the admin who joined first when the owner's account is off", async () => {
    const { owner, team, leaver, pending } = await seedLeaver();
    const newer = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.ADMIN });
    const older = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.ADMIN });
    const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });

    await joinedOn(agent.id, "2020-01-01");
    await joinedOn(older.id, "2021-01-01");
    await joinedOn(newer.id, "2022-01-01");
    await ban(owner.id);

    expect(await setDisabled(newer.id, leaver.id, true)).toMatchObject({ ok: true });
    expect((await findEnvelope(pending.id)).userId).toBe(older.id);
  });

  it("refuses to switch off the last active admin, and changes nothing", async () => {
    const { owner, team, leaver, pending } = await seedLeaver();
    const lastAdmin = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.ADMIN });
    const { user: elsewhere } = await seedUser();

    await ban(owner.id);

    expect(refusalCodeOf(await setDisabled(elsewhere.id, lastAdmin.id, true))).toBe(
      "INVALID_REQUEST",
    );
    expect(
      await db.query.users.findFirst({
        where: eq(users.id, lastAdmin.id),
      }),
    ).toMatchObject({ banned: false });
    expect((await findEnvelope(pending.id)).userId).toBe(leaver.id);
  });

  it("leaves the documents moved when the person is switched on again", async () => {
    const { owner, leaver, pending } = await seedLeaver();

    await setDisabled(owner.id, leaver.id, true);

    expect(await setDisabled(owner.id, leaver.id, false)).toMatchObject({ ok: true });
    expect((await findEnvelope(pending.id)).userId).toBe(owner.id);
  });

  it("lets a vendor finish signing after the sender is switched off", async () => {
    const { owner, team, leaver } = await seedLeaver();
    const { document, recipients: signers } = await seedPendingDocumentWithFullFields({
      owner: leaver,
      teamId: team.id,
      recipients: [seedTestEmail()],
      fields: [],
    });

    await setDisabled(owner.id, leaver.id, true);
    await completeSigning(signers[0].token, document.id);

    expect(
      await db.query.recipients.findFirst({
        where: eq(recipients.id, signers[0].id),
      }),
    ).toMatchObject({ signingStatus: "SIGNED" });
  });
});

describe("the migration for documents that were already stuck", () => {
  it("moves them by the same rule, and leaves the rest alone", async () => {
    const stuck = await seedLeaver();
    const active = await seedLeaver();
    const alone = await seedLeaver();

    await setReplyTo(stuck.pending, stuck.leaver.email);
    await ban(stuck.leaver.id);
    await ban(alone.leaver.id);
    await ban(alone.owner.id);

    await db.execute(
      sql.raw(
        await readFile(
          path.join(
            import.meta.dirname,
            "../../../db/migrations/20261222205446_move_open_documents_from_people_who_left.sql",
          ),
          "utf8",
        ),
      ),
    );

    expect(await findEnvelope(stuck.pending.id)).toMatchObject({
      userId: stuck.owner.id,
      documentMeta: {
        emailReplyTo: null,
      },
    });
    expect((await findEnvelope(stuck.draft.id)).userId).toBe(stuck.owner.id);
    expect((await findEnvelope(stuck.completed.id)).userId).toBe(stuck.leaver.id);
    expect(await findSenderChanges(stuck.pending.id)).toMatchObject([
      {
        data: {
          previousSenderName: "Former Agent",
          previousSenderEmail: stuck.leaver.email,
          senderEmail: stuck.owner.email,
        },
      },
    ]);
    expect((await findEnvelope(active.pending.id)).userId).toBe(active.leaver.id);
    expect((await findEnvelope(alone.pending.id)).userId).toBe(alone.leaver.id);
  });
});
