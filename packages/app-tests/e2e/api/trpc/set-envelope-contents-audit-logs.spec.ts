import { db } from '@graffiti/db/node';
import { documentAuditLogs, documentDatas, envelopeContents, envelopeItems, envelopes } from '@graffiti/db/schema';
import { seedBlankDocument } from '@graffiti/db/seed/documents';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { NEXT_PUBLIC_WEBAPP_URL } from '@graffiti/lib/constants/app';
import { EnvelopeContentType } from '@graffiti/lib/types/envelope-content-meta';
import type { TEnvelopeContentMetaInput } from '@graffiti/lib/types/envelope-content-meta';
import { prefixedId } from '@graffiti/lib/universal/id';
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { and, asc, eq, like } from 'drizzle-orm';

import { apiSignin, WEBAPP_ORIGIN_HEADERS } from '../../fixtures/authentication';

const WEBAPP_BASE_URL = NEXT_PUBLIC_WEBAPP_URL();

test.describe.configure({
  mode: 'parallel',
});

/**
 * Contents are burned into the signed PDF, so authoring them is recorded the
 * same way authoring a field is.
 */

type TextMetaInput = Extract<TEnvelopeContentMetaInput, { type: EnvelopeContentType.TEXT }>;

const textMeta = (overrides: Partial<Omit<TextMetaInput, 'type'>> = {}): TEnvelopeContentMetaInput => ({
  type: EnvelopeContentType.TEXT,
  page: 1,
  positionX: 10,
  positionY: 10,
  width: 20,
  height: 6,
  text: 'Approved',
  ...overrides,
});

const setContents = async (
  page: Page,
  teamId: number,
  envelopeId: string,
  contents: Array<{
    id?: string;
    envelopeItemId: string;
    contentMeta: TEnvelopeContentMetaInput;
    dataContentId?: string | null;
  }>,
) =>
  await page.context().request.post(`${WEBAPP_BASE_URL}/api/trpc/envelope.content.set`, {
    headers: { ...WEBAPP_ORIGIN_HEADERS, 'content-type': 'application/json', 'x-team-id': teamId.toString() },
    data: JSON.stringify({
      json: { envelopeId, contents: contents.map((content) => ({ dataContentId: null, ...content })) },
    }),
  });

const getContentAuditLogs = async (envelopeId: string) =>
  await db.query.documentAuditLogs.findMany({
    where: and(eq(documentAuditLogs.envelopeId, envelopeId), like(documentAuditLogs.type, 'CONTENT_%')),
    orderBy: asc(documentAuditLogs.createdAt),
  });

const setupEnvelope = async (page: Page) => {
  const { user, team } = await seedUser();

  const envelopeRecord = await seedBlankDocument(user, team.id, { internalVersion: 2 });

  await apiSignin({ page, email: user.email, redirectPath: `/t/${team.url}/documents` });

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeRecord.id),
      with: {
        envelopeItems: true,
      },
    }),
    'envelope',
  );

  return { envelope, envelopeItemId: envelope.envelopeItems[0].id, teamId: team.id };
};

test('logs a created content', async ({ page }) => {
  const { envelope, envelopeItemId, teamId } = await setupEnvelope(page);

  const res = await setContents(page, teamId, envelope.id, [{ envelopeItemId, contentMeta: textMeta() }]);

  expect(res.ok()).toBeTruthy();

  const content = assertFound(
    await db.query.envelopeContents.findFirst({
      where: eq(envelopeContents.envelopeId, envelope.id),
    }),
    'content',
  );

  const logs = await getContentAuditLogs(envelope.id);

  expect(logs).toHaveLength(1);
  expect(logs[0].type).toBe('CONTENT_CREATED');
  expect(logs[0].data).toMatchObject({
    contentId: content.id,
    contentType: EnvelopeContentType.TEXT,
    envelopeItemId,
    contentMeta: content.contentMeta,
    dataContentId: null,
  });
});

test('logs a moved content as updated, recording the position', async ({ page }) => {
  const { envelope, envelopeItemId, teamId } = await setupEnvelope(page);

  await setContents(page, teamId, envelope.id, [{ envelopeItemId, contentMeta: textMeta() }]);

  const content = assertFound(
    await db.query.envelopeContents.findFirst({
      where: eq(envelopeContents.envelopeId, envelope.id),
    }),
    'content',
  );

  const res = await setContents(page, teamId, envelope.id, [
    { id: content.id, envelopeItemId, contentMeta: textMeta({ positionX: 55, page: 1 }) },
  ]);

  expect(res.ok()).toBeTruthy();

  const logs = await getContentAuditLogs(envelope.id);

  expect(logs.map((log) => log.type)).toEqual(['CONTENT_CREATED', 'CONTENT_UPDATED']);
  expect(logs[1].data).toMatchObject({
    contentId: content.id,
    changes: [{ type: 'PROPERTY', key: 'positionX', from: 10, to: 55 }],
  });
});

/**
 * A content belongs to the item it was created on. The diff which feeds the
 * audit log does not cover the item, so a move is refused outright rather
 * than applied without a record.
 */
test('rejects moving a content to another envelope item', async ({ page }) => {
  const { envelope, envelopeItemId, teamId } = await setupEnvelope(page);

  const firstItem = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.id, envelopeItemId),
      with: {
        documentData: true,
      },
    }),
    'envelope item',
  );

  const [secondDocumentData] = await db
    .insert(documentDatas)
    .values({
      type: firstItem.documentData.type,
      data: firstItem.documentData.data,
      initialData: firstItem.documentData.initialData,
    })
    .returning();

  const [secondItem] = await db
    .insert(envelopeItems)
    .values({
      id: prefixedId('envelope_item'),
      title: `${firstItem.title} - 2`,
      documentDataId: secondDocumentData.id,
      order: 2,
      envelopeId: envelope.id,
    })
    .returning();

  await setContents(page, teamId, envelope.id, [{ envelopeItemId, contentMeta: textMeta() }]);

  const content = assertFound(
    await db.query.envelopeContents.findFirst({
      where: eq(envelopeContents.envelopeId, envelope.id),
    }),
    'content',
  );

  const res = await setContents(page, teamId, envelope.id, [
    { id: content.id, envelopeItemId: secondItem.id, contentMeta: textMeta() },
  ]);

  expect(res.status()).toBe(400);

  const reloaded = assertFound(
    await db.query.envelopeContents.findFirst({
      where: eq(envelopeContents.id, content.id),
    }),
    'content',
  );

  expect(reloaded.envelopeItemId).toBe(envelopeItemId);

  const logs = await getContentAuditLogs(envelope.id);

  expect(logs.map((log) => log.type)).toEqual(['CONTENT_CREATED']);
});

test('does not log a save which changed nothing', async ({ page }) => {
  const { envelope, envelopeItemId, teamId } = await setupEnvelope(page);

  await setContents(page, teamId, envelope.id, [{ envelopeItemId, contentMeta: textMeta() }]);

  const content = assertFound(
    await db.query.envelopeContents.findFirst({
      where: eq(envelopeContents.envelopeId, envelope.id),
    }),
    'content',
  );

  await setContents(page, teamId, envelope.id, [{ id: content.id, envelopeItemId, contentMeta: textMeta() }]);

  const logs = await getContentAuditLogs(envelope.id);

  expect(logs.map((log) => log.type)).toEqual(['CONTENT_CREATED']);
});

test('logs a removed content as deleted', async ({ page }) => {
  const { envelope, envelopeItemId, teamId } = await setupEnvelope(page);

  await setContents(page, teamId, envelope.id, [{ envelopeItemId, contentMeta: textMeta() }]);

  const content = assertFound(
    await db.query.envelopeContents.findFirst({
      where: eq(envelopeContents.envelopeId, envelope.id),
    }),
    'content',
  );

  const res = await setContents(page, teamId, envelope.id, []);

  expect(res.ok()).toBeTruthy();

  const logs = await getContentAuditLogs(envelope.id);

  expect(logs.map((log) => log.type)).toEqual(['CONTENT_CREATED', 'CONTENT_DELETED']);
  expect(logs[1].data).toMatchObject({
    contentId: content.id,
    contentType: EnvelopeContentType.TEXT,
    envelopeItemId,
  });
});
