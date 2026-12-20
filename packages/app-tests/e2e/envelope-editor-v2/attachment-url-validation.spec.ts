import { db } from '@graffiti/db/node';
import { envelopeAttachments } from '@graffiti/db/schema';
import { seedBlankDocument } from '@graffiti/db/seed/documents';
import { seedTeam } from '@graffiti/db/seed/teams';
import { expect, test } from '@playwright/test';
import { eq } from 'drizzle-orm';

import { apiMutateRaw, apiSignInAs } from '../fixtures/api-seeds';

test.describe.configure({ mode: 'parallel' });

/**
 * Attachment URLs are rendered as link hrefs, so they must be restricted to
 * http(s). The server must reject any other scheme.
 */
const NON_HTTP_URLS = [
  'javascript:alert(document.cookie)',
  'data:text/html,<script>alert(1)</script>',
  'vbscript:msgbox(1)',
  'file:///etc/passwd',
];

test('[ATTACHMENTS]: rejects attachment URLs with a non-http(s) protocol', async () => {
  const { team, owner } = await seedTeam();
  const api = await apiSignInAs(owner, team);

  const envelope = await seedBlankDocument(owner, team.id);

  for (const url of NON_HTTP_URLS) {
    const res = await apiMutateRaw(api, 'envelope.attachment.create', {
      envelopeId: envelope.id,
      data: { label: 'attachment', data: url },
    });

    expect(res.ok(), `expected ${url} to be rejected`).toBe(false);
  }

  const attachments = await db.query.envelopeAttachments.findMany({
    where: eq(envelopeAttachments.envelopeId, envelope.id),
  });
  expect(attachments).toHaveLength(0);
});

test('[ATTACHMENTS]: accepts attachment URLs with an http(s) protocol', async () => {
  const { team, owner } = await seedTeam();
  const api = await apiSignInAs(owner, team);

  const envelope = await seedBlankDocument(owner, team.id);

  const res = await apiMutateRaw(api, 'envelope.attachment.create', {
    envelopeId: envelope.id,
    data: { label: 'safe', data: 'https://example.com/file.pdf' },
  });

  expect(res.ok()).toBe(true);

  const attachments = await db.query.envelopeAttachments.findMany({
    where: eq(envelopeAttachments.envelopeId, envelope.id),
  });
  expect(attachments).toHaveLength(1);
  expect(attachments[0].data).toBe('https://example.com/file.pdf');
});
