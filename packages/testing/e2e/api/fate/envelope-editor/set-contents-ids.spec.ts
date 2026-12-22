import { db } from "@graffiti/db/node";
import { envelopeContents, envelopes } from "@graffiti/db/schema";
import { seedBlankDocument } from "@graffiti/db/seed/documents";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { EnvelopeContentType } from "@graffiti/lib/types/envelope-content-meta";
import type { TEnvelopeContentMetaInput } from "@graffiti/lib/types/envelope-content-meta";
import { count, eq } from "drizzle-orm";
import { expect, test } from "../../../fixtures/test";
import type { Page } from "../../../fixtures/test";

import { apiSignin } from "../../../fixtures/authentication";
import { fateSetContents } from "../../../fixtures/fate-editor";

test.describe.configure({
  mode: "parallel",
});

/**
 * The editor sends every content on every save, and the ones which already
 * exist are identified by their ID. An ID listed twice would update the same
 * content twice, so it is rejected. New contents have no ID, so any number of
 * them can be created in one save.
 */

const textMeta = (text: string, positionY = 10): TEnvelopeContentMetaInput => ({
  type: EnvelopeContentType.TEXT,
  page: 1,
  positionX: 10,
  positionY,
  width: 20,
  height: 6,
  text,
});

type SetContentInput = {
  id?: string;
  envelopeItemId: string;
  contentMeta: TEnvelopeContentMetaInput;
};

const setContents = async (
  page: Page,
  teamId: number,
  envelopeId: string,
  contents: Array<SetContentInput>,
) =>
  await fateSetContents(page, {
    teamId,
    envelopeId,
    contents: contents.map((content) => ({ dataContentId: null, ...content })),
  });

const setupDocument = async (page: Page) => {
  const { user, team } = await seedUser();

  const document = await seedBlankDocument(user, team.id);

  await apiSignin({ page, email: user.email, redirectPath: `/t/${team.url}/documents` });

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
      with: {
        envelopeItems: true,
      },
    }),
    "envelope",
  );

  return { envelopeId: envelope.id, envelopeItemId: envelope.envelopeItems[0].id, teamId: team.id };
};

test("rejects a content listed twice without changing it", async ({ page }) => {
  const { envelopeId, envelopeItemId, teamId } = await setupDocument(page);

  const created = await setContents(page, teamId, envelopeId, [
    { envelopeItemId, contentMeta: textMeta("Original") },
  ]);

  expect(created.ok, JSON.stringify(created)).toBeTruthy();

  const content = assertFound(
    await db.query.envelopeContents.findFirst({
      where: eq(envelopeContents.envelopeId, envelopeId),
    }),
    "content",
  );

  const res = await setContents(page, teamId, envelopeId, [
    { id: content.id, envelopeItemId, contentMeta: textMeta("First edit") },
    { id: content.id, envelopeItemId, contentMeta: textMeta("Second edit") },
  ]);

  expect(res.ok).toBe(false);
  expect(JSON.stringify(res)).toContain("Content IDs must be unique");

  const contents = await db.query.envelopeContents.findMany({
    where: eq(envelopeContents.envelopeId, envelopeId),
  });

  expect(contents).toHaveLength(1);
  expect(contents[0].contentMeta).toEqual(content.contentMeta);
});

test("creates several new contents in one save", async ({ page }) => {
  const { envelopeId, envelopeItemId, teamId } = await setupDocument(page);

  const res = await setContents(page, teamId, envelopeId, [
    { envelopeItemId, contentMeta: textMeta("First", 10) },
    { envelopeItemId, contentMeta: textMeta("Second", 30) },
    { envelopeItemId, contentMeta: textMeta("Third", 50) },
  ]);

  expect(res.ok, JSON.stringify(res)).toBeTruthy();

  const [{ total }] = await db
    .select({ total: count() })
    .from(envelopeContents)
    .where(eq(envelopeContents.envelopeId, envelopeId));

  expect(total).toBe(3);
});
