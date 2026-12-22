import fs from "node:fs";
import path from "node:path";

import { db } from "@graffiti/db/node";
import { documentAuditLogs, envelopeContents, envelopes } from "@graffiti/db/schema";
import { seedBlankDocument } from "@graffiti/db/seed/documents";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import {
  EnvelopeContentType,
  ZEnvelopeContentMetaSchema,
} from "@graffiti/lib/types/envelope-content-meta";
import { generateDatabaseId } from "@graffiti/lib/universal/id";
import { and, eq } from "drizzle-orm";

import { apiReadUpload, apiSignInAs, apiTeamId } from "../../fixtures/api-seeds";
import type { APIRequestContext } from "../../fixtures/test";
import { expect, test } from "../../fixtures/test";

/**
 * Replacing an envelope item's PDF already drops fields which fall beyond the
 * new page count. Contents have to be dropped for the same reason: at seal
 * time they are looked up by page, so one left behind is either drawn onto
 * the certificate or aborts the job.
 */

const singlePagePdf = fs.readFileSync(path.join(__dirname, "../../../../../assets/example.pdf"));
const multiPagePdf = fs.readFileSync(
  path.join(__dirname, "../../../../../assets/field-font-alignment.pdf"),
);

const textMetaOnPage = (page: number) => ({
  type: EnvelopeContentType.TEXT,
  page,
  positionX: 10,
  positionY: 10,
  width: 20,
  height: 6,
  text: `Page ${page}`,
});

const getContentDeletedLogs = async (envelopeId: string) =>
  await db.query.documentAuditLogs.findMany({
    where: and(
      eq(documentAuditLogs.envelopeId, envelopeId),
      eq(documentAuditLogs.type, "CONTENT_DELETED"),
    ),
  });

const replacePdf = async (
  api: APIRequestContext,
  envelopeId: string,
  buffer: Buffer,
  name: string,
) => {
  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
      with: {
        envelopeItems: true,
      },
    }),
    "envelope",
  );

  const formData = new FormData();

  formData.append("teamId", String(apiTeamId(api)));
  formData.append("file", new File([new Uint8Array(buffer)], name, { type: "application/pdf" }));

  const response = await api.post(
    `/api/files/envelope/${envelopeId}/envelopeItem/${envelope.envelopeItems[0].id}/replace-pdf`,
    {
      multipart: formData,
    },
  );

  await apiReadUpload(response, "replace PDF");
};

test("replacing a PDF drops contents which fall beyond the new page count", async () => {
  const { user, team } = await seedUser();

  const document = await seedBlankDocument(user, team.id);
  const api = await apiSignInAs(user, team);

  // Start from a three page PDF.
  await replacePdf(api, document.id, multiPagePdf, "multi-page.pdf");

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
      with: {
        envelopeItems: true,
      },
    }),
    "envelope",
  );

  const envelopeItemId = envelope.envelopeItems[0].id;

  const [pageOneContentId, pageThreeContentId] = [
    generateDatabaseId("envelope_content"),
    generateDatabaseId("envelope_content"),
  ];

  await db.insert(envelopeContents).values(
    [
      { id: pageOneContentId, page: 1 },
      { id: pageThreeContentId, page: 3 },
    ].map(({ id, page }) => ({
      id,
      envelopeId: envelope.id,
      envelopeItemId,
      contentMeta: ZEnvelopeContentMetaSchema.parse(textMetaOnPage(page)),
    })),
  );

  await replacePdf(api, document.id, singlePagePdf, "single-page.pdf");

  const contents = await db.query.envelopeContents.findMany({
    where: eq(envelopeContents.envelopeId, envelope.id),
    columns: {
      id: true,
      contentMeta: true,
    },
  });

  // The page 1 content survives, the page 3 content is gone.
  expect(contents).toHaveLength(1);
  expect(contents[0].id).toBe(pageOneContentId);

  // The dropped content is logged the same way one removed in the editor is,
  // attributed to the user who replaced the PDF.
  const deletedLogs = await getContentDeletedLogs(envelope.id);

  expect(deletedLogs).toHaveLength(1);
  expect(deletedLogs[0].data).toEqual({
    contentId: pageThreeContentId,
    contentType: EnvelopeContentType.TEXT,
    envelopeItemId,
  });
  expect(deletedLogs[0].userId).toBe(user.id);
  expect(deletedLogs[0].email).toBe(user.email);
});

test("replacing a PDF keeps contents which still fit", async () => {
  const { user, team } = await seedUser();

  const document = await seedBlankDocument(user, team.id);
  const api = await apiSignInAs(user, team);

  await replacePdf(api, document.id, multiPagePdf, "multi-page.pdf");

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
      with: {
        envelopeItems: true,
      },
    }),
    "envelope",
  );

  await db.insert(envelopeContents).values(
    [1, 2, 3].map((page) => ({
      id: generateDatabaseId("envelope_content"),
      envelopeId: envelope.id,
      envelopeItemId: envelope.envelopeItems[0].id,
      contentMeta: ZEnvelopeContentMetaSchema.parse(textMetaOnPage(page)),
    })),
  );

  // Replacing with another three page PDF leaves them all in place.
  await replacePdf(api, document.id, multiPagePdf, "multi-page-again.pdf");

  const contents = await db.query.envelopeContents.findMany({
    where: eq(envelopeContents.envelopeId, envelope.id),
  });

  expect(contents).toHaveLength(3);
  expect(await getContentDeletedLogs(envelope.id)).toHaveLength(0);
});
