import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { envelopeItems } from "@db/schema/index";
import { seedTestEmail } from "@db/seed/users";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import { request as playwrightRequest } from "@playwright/test";
import { eq } from "drizzle-orm";

import { apiCreateTestContext, apiSeedDraftDocument, apiTeamId } from "../../../fixtures/api-seeds";
import { getAppUrl } from "../../../fixtures/app-url";
import { WEBAPP_ORIGIN_HEADERS } from "../../../fixtures/authentication";
import type { APIRequestContext } from "../../../fixtures/test";
import { expect, test } from "../../../fixtures/test";

test.describe.configure({
  mode: "parallel",
});

const examplePdf = fs.readFileSync(
  path.join(import.meta.dirname, "../../../../../../assets/example.pdf"),
);

const seedDocumentWithField = async () =>
  await apiSeedDraftDocument({
    recipients: [{ email: seedTestEmail(), name: "Signer" }],
    fieldsPerRecipient: [
      [{ type: FieldType.SIGNATURE, page: 1, positionX: 5, positionY: 5, width: 20, height: 5 }],
    ],
  });

const replacePdf = async (
  api: APIRequestContext,
  {
    envelopeId,
    envelopeItemId,
    teamId,
  }: { envelopeId: string; envelopeItemId: string; teamId: number },
) => {
  const form = new FormData();

  form.append("teamId", String(teamId));
  form.append(
    "file",
    new File([new Uint8Array(examplePdf)], "replacement.pdf", { type: "application/pdf" }),
  );

  return await api.post(
    `/api/files/envelope/${envelopeId}/envelopeItem/${envelopeItemId}/replace-pdf`,
    {
      multipart: form,
    },
  );
};

test("a user outside the team and a signed-out request cannot replace a PDF", async () => {
  const { envelope, team } = await seedDocumentWithField();
  const [item] = envelope.envelopeItems;
  const outsider = await apiCreateTestContext();
  const anonymous = await playwrightRequest.newContext({
    baseURL: getAppUrl(),
    extraHTTPHeaders: WEBAPP_ORIGIN_HEADERS,
  });

  for (const teamId of [outsider.team.id, team.id]) {
    const replaced = await replacePdf(outsider.api, {
      envelopeId: envelope.id,
      envelopeItemId: item.id,
      teamId,
    });

    expect(replaced.ok()).toBe(false);
  }

  const signedOut = await replacePdf(anonymous, {
    envelopeId: envelope.id,
    envelopeItemId: item.id,
    teamId: team.id,
  });

  expect(signedOut.status()).toBe(401);

  const unchanged = await db.query.envelopeItems.findFirst({
    where: eq(envelopeItems.id, item.id),
  });

  expect(unchanged?.documentDataId).toBe(item.documentDataId);
});

test("replacing a PDF answers with the rate limit and refuses a body that is not multipart", async () => {
  const { envelope, api } = await seedDocumentWithField();
  const envelopeItemId = envelope.envelopeItems[0].id;

  const replaced = await replacePdf(api, {
    envelopeId: envelope.id,
    envelopeItemId,
    teamId: apiTeamId(api),
  });

  expect(replaced.ok(), await replaced.text()).toBe(true);
  expect(replaced.headers()["x-ratelimit-limit"]).toBe("100");

  const notMultipart = await api.post(
    `/api/files/envelope/${envelope.id}/envelopeItem/${envelopeItemId}/replace-pdf`,
    {
      data: {
        teamId: apiTeamId(api),
      },
    },
  );

  expect(notMultipart.status()).toBe(400);
  expect(JSON.stringify(await notMultipart.json())).toContain("INVALID_BODY");
});
