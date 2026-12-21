import { DocumentVisibility, TeamMemberRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { envelopeAttachments } from '@graffiti/db/schema';
import { seedBlankDocument } from '@graffiti/db/seed/documents';
import { seedTeam, seedTeamMember } from '@graffiti/db/seed/teams';
import { eq } from 'drizzle-orm';
import { expect, test } from '../fixtures/test';
import type { APIRequestContext } from '../fixtures/test';

import { apiMutateRaw, apiSignInAs } from '../fixtures/api-seeds';

test.describe.configure({ mode: 'parallel' });

const canReadEnvelope = async (api: APIRequestContext, envelopeId: string) => {
  const res = await api.get('/api/trpc/envelope.get', {
    params: { input: JSON.stringify({ json: { envelopeId } }) },
  });

  return res.ok();
};

/**
 * Attachment create/delete/list must enforce document visibility, not just
 * team membership. A member whose visibility tier excludes a restricted
 * envelope must not be able to read or mutate its attachments.
 */
test('[ATTACHMENTS]: a member cannot create attachments on a restricted document', async () => {
  const { team, owner } = await seedTeam();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });
  const memberApi = await apiSignInAs(member, team);

  const envelope = await seedBlankDocument(owner, team.id, {
    createDocumentOptions: { visibility: DocumentVisibility.ADMIN },
  });

  expect(await canReadEnvelope(memberApi, envelope.id)).toBe(false);

  const createRes = await apiMutateRaw(memberApi, 'envelope.attachment.create', {
    envelopeId: envelope.id,
    data: { label: 'attachment', data: 'https://example.com' },
  });

  expect(createRes.ok()).toBe(false);

  const attachments = await db.query.envelopeAttachments.findMany({
    where: eq(envelopeAttachments.envelopeId, envelope.id),
  });
  expect(attachments).toHaveLength(0);
});

test('[ATTACHMENTS]: a member cannot delete an attachment on a restricted document', async () => {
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
      type: 'link',
      label: 'original',
      data: 'https://example.com/original',
    })
    .returning();

  expect(await canReadEnvelope(memberApi, envelope.id)).toBe(false);

  const deleteRes = await apiMutateRaw(memberApi, 'envelope.attachment.delete', { id: attachment.id });

  expect(deleteRes.ok()).toBe(false);
  expect(
    await db.query.envelopeAttachments.findFirst({
      where: eq(envelopeAttachments.id, attachment.id),
    }),
  ).not.toBeUndefined();
});

test('[ATTACHMENTS]: a member cannot list attachments on a restricted document', async () => {
  const { team, owner } = await seedTeam();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });
  const memberApi = await apiSignInAs(member, team);

  const envelope = await seedBlankDocument(owner, team.id, {
    createDocumentOptions: { visibility: DocumentVisibility.ADMIN },
  });

  await db.insert(envelopeAttachments).values({
    envelopeId: envelope.id,
    type: 'link',
    label: 'restricted',
    data: 'https://example.com/restricted',
  });

  const findRes = await memberApi.get('/api/trpc/envelope.attachment.find', {
    params: { input: JSON.stringify({ json: { envelopeId: envelope.id } }) },
  });

  expect(findRes.ok()).toBe(false);
});
