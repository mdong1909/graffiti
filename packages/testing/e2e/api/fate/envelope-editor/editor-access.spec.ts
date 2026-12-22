import fs from "node:fs";
import path from "node:path";

import { FieldType, TeamMemberRole } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { envelopes, fields as fieldsTable } from "@graffiti/db/schema";
import { seedTeamMember } from "@graffiti/db/seed/teams";
import { seedTestEmail } from "@graffiti/db/seed/users";
import { generateDatabaseId } from "@graffiti/lib/universal/id";
import { request as playwrightRequest } from "@playwright/test";
import { eq } from "drizzle-orm";

import {
  apiCreateTestContext,
  apiSeedDraftDocument,
  apiSignInAs,
  apiTeamId,
  apiTeamUrl,
} from "../../../fixtures/api-seeds";
import { getAppUrl } from "../../../fixtures/app-url";
import { WEBAPP_ORIGIN_HEADERS } from "../../../fixtures/authentication";
import {
  fateDeleteEnvelopeItem,
  fateGetEditorEnvelope,
  fateSetFields,
} from "../../../fixtures/fate-editor";
import { fateErrorCode } from "../../../fixtures/fate-envelope";
import type { APIRequestContext } from "../../../fixtures/test";
import { expect, test } from "../../../fixtures/test";

test.describe.configure({
  mode: "parallel",
});

const examplePdf = fs.readFileSync(path.join(__dirname, "../../../../../../assets/example.pdf"));

const seedDocumentWithField = async () =>
  await apiSeedDraftDocument({
    recipients: [{ email: seedTestEmail(), name: "Signer" }],
    fieldsPerRecipient: [
      [{ type: FieldType.SIGNATURE, page: 1, positionX: 5, positionY: 5, width: 20, height: 5 }],
    ],
  });

type SeededDocument = Awaited<ReturnType<typeof seedDocumentWithField>>;

const storedFieldIds = async (envelopeId: string) =>
  (
    await db.query.fields.findMany({
      where: eq(fieldsTable.envelopeId, envelopeId),
      columns: {
        id: true,
      },
    })
  ).map((field) => field.id);

const newSignatureField = ({ envelope }: SeededDocument, id?: string) => ({
  ...(id !== undefined && { id }),
  envelopeItemId: envelope.envelopeItems[0].id,
  recipientId: envelope.recipients[0].id,
  type: FieldType.SIGNATURE,
  page: 1,
  positionX: 40,
  positionY: 40,
  width: 20,
  height: 5,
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

test("a user outside the team cannot read the editor envelope or save to it", async () => {
  const seeded = await seedDocumentWithField();
  const { envelope, api } = seeded;
  const outsider = await apiCreateTestContext();
  const fieldsBefore = await storedFieldIds(envelope.id);

  const inOwnersTeam = await fateGetEditorEnvelope(outsider.api, {
    teamUrl: await apiTeamUrl(api),
    envelopeId: envelope.id,
  });
  const inOwnTeam = await fateGetEditorEnvelope(outsider.api, {
    teamUrl: outsider.team.url,
    envelopeId: envelope.id,
  });

  expect(inOwnersTeam.envelope).toBeNull();
  expect(inOwnTeam.envelope).toBeNull();

  for (const teamId of [outsider.team.id, apiTeamId(api)]) {
    const saved = await fateSetFields(outsider.api, {
      teamId,
      envelopeId: envelope.id,
      envelopeType: "DOCUMENT",
      fields: [],
    });

    expect(saved.ok).toBe(false);

    const deleted = await fateDeleteEnvelopeItem(outsider.api, {
      teamId,
      envelopeId: envelope.id,
      id: envelope.envelopeItems[0].id,
    });

    expect(deleted.ok).toBe(false);

    const replaced = await replacePdf(outsider.api, {
      envelopeId: envelope.id,
      envelopeItemId: envelope.envelopeItems[0].id,
      teamId,
    });

    expect(replaced.ok()).toBe(false);
  }

  expect(await storedFieldIds(envelope.id)).toEqual(fieldsBefore);

  const unchanged = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelope.id),
    with: {
      envelopeItems: true,
    },
  });

  expect(unchanged?.envelopeItems.map((item) => item.documentDataId)).toEqual(
    envelope.envelopeItems.map((item) => item.documentDataId),
  );
});

test("a team member below the document visibility cannot read or save it", async () => {
  const seeded = await seedDocumentWithField();
  const { envelope, team } = seeded;

  await db
    .update(envelopes)
    .set({
      visibility: "ADMIN",
    })
    .where(eq(envelopes.id, envelope.id));

  const member = await seedTeamMember({
    teamId: team.id,
    role: TeamMemberRole.MEMBER,
  });
  const memberApi = await apiSignInAs(member, team);

  const read = await fateGetEditorEnvelope(memberApi, {
    teamUrl: team.url,
    envelopeId: envelope.id,
  });

  expect(read.envelope).toBeNull();

  const saved = await fateSetFields(memberApi, {
    teamId: team.id,
    envelopeId: envelope.id,
    envelopeType: "DOCUMENT",
    fields: [],
  });

  expect(saved.ok).toBe(false);
  expect(await storedFieldIds(envelope.id)).toHaveLength(1);
});

test("signed-out requests are refused", async () => {
  const { envelope, team } = await seedDocumentWithField();

  const anonymous = await playwrightRequest.newContext({
    baseURL: getAppUrl(),
    extraHTTPHeaders: WEBAPP_ORIGIN_HEADERS,
  });

  const read = await fateGetEditorEnvelope(anonymous, {
    teamUrl: team.url,
    envelopeId: envelope.id,
  });

  expect(read.envelope).toBeNull();

  const saved = await fateSetFields(anonymous, {
    teamId: team.id,
    envelopeId: envelope.id,
    envelopeType: "DOCUMENT",
    fields: [],
  });

  expect(saved.ok).toBe(false);

  const replaced = await replacePdf(anonymous, {
    envelopeId: envelope.id,
    envelopeItemId: envelope.envelopeItems[0].id,
    teamId: team.id,
  });

  expect(replaced.status()).toBe(401);
  expect(await storedFieldIds(envelope.id)).toHaveLength(1);
});

test("a new field may only bring an unused id in the generated format", async () => {
  const seeded = await seedDocumentWithField();
  const other = await seedDocumentWithField();
  const [otherFieldId] = await storedFieldIds(other.envelope.id);
  const fieldsBefore = await storedFieldIds(seeded.envelope.id);

  const save = async (id: string) =>
    await fateSetFields(seeded.api, {
      teamId: apiTeamId(seeded.api),
      envelopeId: seeded.envelope.id,
      envelopeType: "DOCUMENT",
      fields: [
        ...fieldsBefore.map((existingId) => ({ id: existingId, ...newSignatureField(seeded) })),
        newSignatureField(seeded, id),
      ],
    });

  expect(fateErrorCode(await save(otherFieldId))).toBe("INVALID_REQUEST");
  expect(fateErrorCode(await save("field_not-generated"))).toBe("INVALID_BODY");
  expect(await storedFieldIds(seeded.envelope.id)).toEqual(fieldsBefore);

  const generatedId = generateDatabaseId("field");
  const adopted = await save(generatedId);

  expect(adopted.ok, JSON.stringify(adopted)).toBe(true);
  expect(await storedFieldIds(seeded.envelope.id)).toContain(generatedId);
  expect(await storedFieldIds(other.envelope.id)).toEqual([otherFieldId]);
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
