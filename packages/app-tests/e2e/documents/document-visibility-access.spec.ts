import { DocumentStatus, DocumentVisibility, TeamMemberRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { envelopes } from '@graffiti/db/schema';
import { seedBlankDocument } from '@graffiti/db/seed/documents';
import { seedTeamMember } from '@graffiti/db/seed/teams';
import { seedUser } from '@graffiti/db/seed/users';
import { dataTransformer } from '@graffiti/trpc/utils/data-transformer';
import { eq } from 'drizzle-orm';
import { apiMutateRaw, apiSignInAs } from '../fixtures/api-seeds';
import type { APIRequestContext } from '../fixtures/test';
import { expect, test } from '../fixtures/test';

test.describe.configure({ mode: 'parallel' });

const canReadEnvelope = async (api: APIRequestContext, envelopeId: string) => {
  const response = await api.get('/api/trpc/envelope.get', {
    params: { input: JSON.stringify(dataTransformer.serialize({ envelopeId })) },
  });

  return response.ok();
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
  const memberApi = await apiSignInAs(member, team);

  expect(await canReadEnvelope(memberApi, envelope.id)).toBe(false);

  const response = await apiMutateRaw(memberApi, 'envelope.delete', { envelopeId: envelope.id });

  expect(response.ok()).toBe(false);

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
  const managerApi = await apiSignInAs(manager, team);

  expect(await canReadEnvelope(managerApi, envelope.id)).toBe(false);

  const response = await apiMutateRaw(managerApi, 'envelope.cancel', {
    envelopeId: envelope.id,
    reason: 'test-cancel',
  });

  expect(response.ok()).toBe(false);

  const after = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelope.id),
  });
  expect(after?.status).toBe(DocumentStatus.PENDING);
});
