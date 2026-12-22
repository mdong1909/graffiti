import { DocumentVisibility, TeamMemberRole } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { envelopeAttachments } from "@graffiti/db/schema";
import { seedBlankDocument } from "@graffiti/db/seed/documents";
import { seedTeam, seedTeamMember } from "@graffiti/db/seed/teams";
import { eq } from "drizzle-orm";
import { expect, test } from "../../fixtures/test";
import type { APIRequestContext } from "../../fixtures/test";

import { apiSignInAs } from "../../fixtures/api-seeds";
import { callFate } from "../../fixtures/fate";
import { fateEnvelope } from "../../fixtures/fate-envelope";
import { getSignRoute } from "../../fixtures/signing";

test.describe.configure({ mode: "parallel" });

const canReadEnvelope = async (api: APIRequestContext, teamUrl: string, envelopeId: string) => {
  const { envelope } = await fateEnvelope(api, { teamUrl, envelopeId });

  return envelope !== null;
};

/**
 * Attachment create/delete/list must enforce document visibility, not just
 * team membership. A member whose visibility tier excludes a restricted
 * envelope must not be able to read or mutate its attachments.
 */
test("[ATTACHMENTS]: a member cannot create attachments on a restricted document", async () => {
  const { team, owner } = await seedTeam();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });
  const memberApi = await apiSignInAs(member, team);

  const envelope = await seedBlankDocument(owner, team.id, {
    createDocumentOptions: { visibility: DocumentVisibility.ADMIN },
  });

  expect(await canReadEnvelope(memberApi, team.url, envelope.id)).toBe(false);

  const create = await callFate(memberApi, {
    kind: "mutation",
    name: "envelopeAttachment.create",
    input: {
      teamId: team.id,
      envelopeId: envelope.id,
      data: {
        label: "attachment",
        data: "https://example.com",
      },
    },
    select: ["id"],
  });

  expect(create.ok).toBe(false);

  const attachments = await db.query.envelopeAttachments.findMany({
    where: eq(envelopeAttachments.envelopeId, envelope.id),
  });
  expect(attachments).toHaveLength(0);
});

test("[ATTACHMENTS]: a member cannot delete an attachment on a restricted document", async () => {
  const { team, owner } = await seedTeam();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });
  const memberApi = await apiSignInAs(member, team);

  const envelope = await seedBlankDocument(owner, team.id, {
    createDocumentOptions: { visibility: DocumentVisibility.ADMIN },
  });

  const [attachment] = await db
    .insert(envelopeAttachments)
    .values({
      envelopeId: envelope.id,
      type: "link",
      label: "original",
      data: "https://example.com/original",
    })
    .returning();

  expect(await canReadEnvelope(memberApi, team.url, envelope.id)).toBe(false);

  const remove = await callFate(memberApi, {
    kind: "mutation",
    name: "envelopeAttachment.delete",
    input: {
      teamId: team.id,
      id: attachment.id,
    },
    select: ["id"],
  });

  expect(remove.ok).toBe(false);
  expect(
    await db.query.envelopeAttachments.findFirst({
      where: eq(envelopeAttachments.id, attachment.id),
    }),
  ).not.toBeUndefined();
});

test("[ATTACHMENTS]: a member cannot list attachments on a restricted document", async () => {
  const { team, owner } = await seedTeam();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });
  const memberApi = await apiSignInAs(member, team);

  const envelope = await seedBlankDocument(owner, team.id, {
    createDocumentOptions: { visibility: DocumentVisibility.ADMIN },
  });

  await db.insert(envelopeAttachments).values({
    envelopeId: envelope.id,
    type: "link",
    label: "restricted",
    data: "https://example.com/restricted",
  });

  const asMember = await fateEnvelope(memberApi, { teamUrl: team.url, envelopeId: envelope.id });
  const asOwner = await fateEnvelope(await apiSignInAs(owner, team), {
    teamUrl: team.url,
    envelopeId: envelope.id,
  });

  expect(asMember.envelope).toBeNull();
  expect(asOwner.envelope?.attachments.map((attachment) => attachment.label)).toEqual([
    "restricted",
  ]);

  // The signing-token read is for recipients only: a session without the envelope's token is refused.
  const byToken = await getSignRoute(memberApi, "not-a-recipient-token", "attachments", {
    envelopeId: envelope.id,
  });

  expect(byToken.status()).toBe(404);
});
