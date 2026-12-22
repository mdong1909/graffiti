import { SigningStatus, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import type { Recipient, Team, User } from "@graffiti/shared/records/rows.ts";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { recipients, users } from "../../../../db/schema/index";
import { seedBlankDocument, seedPendingDocument } from "../../../../db/seed/documents";
import { seedInvite, seedTeamMember } from "../../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs } from "../../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import { acceptTeamInvitation } from "../../../server/team/accept-team-invitation";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const findRecipients = async (envelopeId: string) =>
  await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, envelopeId),
    orderBy: asc(recipients.id),
  });

const linkOf = async (envelopeId: string) => (await findRecipients(envelopeId))[0].userId;

const saveRecipients = async (
  { owner, team, envelopeId }: { owner: User; team: Pick<Team, "id">; envelopeId: string },
  inputs: Array<Partial<Pick<Recipient, "id">> & { email: string }>,
) => {
  const result = await callFateAs(owner.id, {
    kind: "mutation",
    name: "envelope.setRecipients",
    input: {
      teamId: team.id,
      envelopeId,
      envelopeType: "DOCUMENT",
      recipients: inputs.map((input) => ({ name: "Signer", role: "SIGNER", ...input })),
    },
    select: ["id"],
  });

  expect(result).toMatchObject({ ok: true });

  return await findRecipients(envelopeId);
};

describe("saving the recipients of a document", () => {
  it("links a member, keeps the link when their email changes, and drops it for another email", async () => {
    const { user: owner, team } = await seedUser();
    const { user: outsider } = await seedUser();
    const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });
    const { id: envelopeId } = await seedBlankDocument(owner, team.id);
    const document = { owner, team, envelopeId };

    const [member, vendor] = await saveRecipients(document, [
      { email: council.email.toUpperCase() },
      { email: outsider.email },
    ]);

    expect(member.userId).toBe(council.id);
    expect(vendor.userId).toBeNull();

    await db
      .update(users)
      .set({
        email: seedTestEmail(),
      })
      .where(eq(users.id, council.id));

    const [unchanged] = await saveRecipients(document, [
      { id: member.id, email: member.email },
      { id: vendor.id, email: vendor.email },
    ]);

    expect(unchanged.userId).toBe(council.id);

    const [replaced] = await saveRecipients(document, [
      { id: member.id, email: seedTestEmail() },
      { id: vendor.id, email: vendor.email },
    ]);

    expect(replaced.userId).toBeNull();
  });
});

describe("joining from an invite", () => {
  it("links the contracts still waiting for that person, in this estate only", async () => {
    const { user: owner, team } = await seedUser();
    const { user: otherOwner, team: otherTeam } = await seedUser();
    const { user: invited } = await seedUser();

    const waiting = await seedPendingDocument(owner, team.id, [invited.email.toUpperCase()]);
    const signed = await seedPendingDocument(owner, team.id, [invited.email]);
    const elsewhere = await seedPendingDocument(otherOwner, otherTeam.id, [invited.email]);

    await db
      .update(recipients)
      .set({
        signingStatus: SigningStatus.SIGNED,
      })
      .where(eq(recipients.envelopeId, signed.id));

    const { token } = await seedInvite({ email: invited.email, teamId: team.id });

    await acceptTeamInvitation({ token });

    expect(await linkOf(waiting.id)).toBe(invited.id);
    expect(await linkOf(signed.id)).toBeNull();
    expect(await linkOf(elsewhere.id)).toBeNull();
  });
});
