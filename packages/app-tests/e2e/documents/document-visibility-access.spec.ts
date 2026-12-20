import { DocumentStatus, DocumentVisibility, TeamMemberRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { envelopes } from '@graffiti/db/schema';
import { seedBlankDocument } from '@graffiti/db/seed/documents';
import { seedTeamMember } from '@graffiti/db/seed/teams';
import { seedUser } from '@graffiti/db/seed/users';
import { cancelDocument } from '@graffiti/lib/server-only/document/cancel-document';
import { deleteDocument } from '@graffiti/lib/server-only/document/delete-document';
import { getEnvelopeWhere } from '@graffiti/lib/server-only/envelope/get-envelope-by-id';
import { expect, test } from '@playwright/test';
import { eq } from 'drizzle-orm';

const requestMetadata = {
  auth: null,
  requestMetadata: {},
  source: 'app' as const,
};

test.describe.configure({ mode: 'parallel' });

const canReadEnvelope = async (envelopeId: string, userId: number, teamId: number) => {
  try {
    const { envelopeWhere } = await getEnvelopeWhere({
      id: { type: 'envelopeId', id: envelopeId },
      userId,
      teamId,
      type: null,
    });

    const envelope = await db.query.envelopes.findFirst({
      where: envelopeWhere,
    });

    return envelope !== undefined;
  } catch {
    return false;
  }
};

test('[DOCUMENTS]: a member cannot delete a document with restricted visibility', async () => {
  const { user: owner, team } = await seedUser();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });

  const envelope = await seedBlankDocument(owner, team.id, {
    createDocumentOptions: {
      visibility: DocumentVisibility.ADMIN,
      status: DocumentStatus.DRAFT,
    },
  });

  // The member cannot read an ADMIN-visibility document, so they must not be
  // able to delete it either.
  expect(await canReadEnvelope(envelope.id, member.id, team.id)).toBe(false);

  await expect(
    deleteDocument({
      id: { type: 'envelopeId', id: envelope.id },
      userId: member.id,
      teamId: team.id,
      requestMetadata,
    }),
  ).rejects.toThrow();

  const stillExists = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelope.id),
  });
  expect(stillExists).toBeDefined();
});

test('[DOCUMENTS]: a manager cannot cancel a document with restricted visibility', async () => {
  const { user: owner, team } = await seedUser();
  const manager = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MANAGER });

  const envelope = await seedBlankDocument(owner, team.id, {
    createDocumentOptions: {
      visibility: DocumentVisibility.ADMIN,
      status: DocumentStatus.PENDING,
    },
  });

  // A manager outranks a member but still cannot read an ADMIN-visibility
  // document, so cancellation must be blocked despite the sufficient role.
  expect(await canReadEnvelope(envelope.id, manager.id, team.id)).toBe(false);

  await expect(
    cancelDocument({
      id: { type: 'envelopeId', id: envelope.id },
      userId: manager.id,
      teamId: team.id,
      reason: 'test-cancel',
      requestMetadata,
    }),
  ).rejects.toThrow();

  const after = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelope.id),
  });
  expect(after?.status).toBe(DocumentStatus.PENDING);
});
