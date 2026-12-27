import { db } from "@db/client";
import { envelopes, fields, recipients } from "@db/schema/index";
import { seedBlankDocument, seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedTeamMember } from "@db/seed/teams";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { SIGNATURE_DISCLOSURE_VERSION } from "@graffiti/shared/constants/signature-disclosure.ts";
import {
  DocumentStatus,
  FieldType,
  RecipientRole,
  SigningStatus,
  EstateMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { eq, sql } from "drizzle-orm";

import { newAdminApi, newAnonymousApi } from "../fixtures/api-contexts";
import { apiSignInAs } from "../fixtures/api-seeds";
import { apiSignin } from "../fixtures/authentication";
import { showFileDetails } from "../fixtures/documents";
import { callFate } from "../fixtures/fate";
import { findFilePath } from "../fixtures/file-paths";
import { requestWhileHeld } from "../fixtures/races";
import type { Tx } from "../fixtures/races";
import { confirmSigningViaApi, getSignRoute, postSignRoute } from "../fixtures/signing";
import { appErrorCodeOf } from "../fixtures/teams";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

/** Starts `request` while another transaction holds the envelope, which then makes `change` and commits. */
const requestDuring = async <T>(
  envelopeId: string,
  request: () => Promise<T>,
  change: (tx: Tx) => Promise<void>,
) =>
  await requestWhileHeld(
    sql`SELECT 1 FROM "Envelope" WHERE "id" = ${envelopeId} FOR UPDATE`,
    request,
    change,
  );

const findRecipient = async (id: number) =>
  assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, id),
    }),
    "recipient",
  );

test("[SENT_ENVELOPE]: an edit that started on the draft is refused when the send commits first", async () => {
  const { user: owner, team } = await seedUser();
  const draft = await seedBlankDocument(owner, team.id);
  const api = await apiSignInAs(owner);

  const result = await requestDuring(
    draft.id,
    async () =>
      await callFate(api, {
        kind: "mutation",
        name: "envelope.setRecipients",
        input: {
          estateId: team.id,
          envelopeId: draft.id,
          recipients: [
            { email: seedTestEmail(), name: "Late", role: RecipientRole.SIGNER, signingOrder: 1 },
          ],
        },
        select: ["id"],
      }),
    async (tx) => {
      await tx
        .update(envelopes)
        .set({
          status: DocumentStatus.PENDING,
        })
        .where(eq(envelopes.id, draft.id));
    },
  );

  expect(appErrorCodeOf(result)).toBe("ENVELOPE_LOCKED");
  expect(await db.$count(recipients, eq(recipients.envelopeId, draft.id))).toBe(0);
});

for (const action of ["complete", "reject"] as const) {
  test(`[SENT_ENVELOPE]: a ${action} that started with the old link is refused when the link changes first`, async () => {
    const { user: owner, team } = await seedUser();
    const { document, recipients: signers } = await seedPendingDocumentWithFullFields({
      owner,
      estateId: team.id,
      recipients: [seedTestEmail()],
      fields: [],
    });
    const [signer] = signers;
    const anonymous = await newAnonymousApi();

    const response = await requestDuring(
      document.id,
      async () =>
        await postSignRoute(anonymous, signer.token, action, {
          envelopeId: document.id,
          reason: "Wrong price",
          agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
        }),
      async (tx) => {
        await tx
          .update(recipients)
          .set({
            token: crypto.randomUUID(),
          })
          .where(eq(recipients.id, signer.id));
      },
    );

    expect(response.ok()).toBe(false);
    expect((await findRecipient(signer.id)).signingStatus).toBe(SigningStatus.NOT_SIGNED);
  });
}

test("[SENT_ENVELOPE]: a field saved with the old link is refused when the link changes first", async () => {
  const { user: owner, team } = await seedUser();
  const { document, recipients: signers } = await seedPendingDocumentWithFullFields({
    owner,
    estateId: team.id,
    recipients: [seedTestEmail()],
    fields: [FieldType.TEXT],
  });
  const [signer] = signers;
  const [field] = signer.fields;
  const anonymous = await newAnonymousApi();

  const response = await requestDuring(
    document.id,
    async () =>
      await postSignRoute(anonymous, signer.token, "field", {
        fieldId: field.id,
        fieldValue: {
          type: FieldType.TEXT,
          value: "Old words",
        },
      }),
    async (tx) => {
      await tx
        .update(recipients)
        .set({
          token: crypto.randomUUID(),
        })
        .where(eq(recipients.id, signer.id));
    },
  );

  expect(response.ok()).toBe(false);
  expect(
    await db.query.fields.findFirst({
      where: eq(fields.id, field.id),
    }),
  ).toMatchObject({ inserted: false });
});

test("[SENT_ENVELOPE]: an agent replaces a signer who left, and only the new link opens anything", async ({
  page,
}) => {
  const { user: owner, team } = await seedUser();
  const agent = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.AGENT });
  const leaver = await seedTeamMember({
    estateId: team.id,
    role: EstateMemberRole.COUNCIL,
    name: "Former Member",
  });
  const successor = await seedTeamMember({
    estateId: team.id,
    role: EstateMemberRole.COUNCIL,
    name: "New Member",
  });
  const { document, recipients: signers } = await seedPendingDocumentWithFullFields({
    owner,
    estateId: team.id,
    recipients: [leaver.email],
    fields: [],
  });
  const [signer] = signers;
  const item = assertFound(
    await db.query.envelopeItems.findFirst({
      where: (table, { eq: equals }) => equals(table.envelopeId, document.id),
    }),
    "envelope item",
  );

  await callFate(await newAdminApi(), {
    kind: "mutation",
    name: "adminUser.disable",
    input: {
      id: leaver.id,
    },
    select: ["id"],
  });

  await apiSignin({ page, email: agent.email, redirectPath: await findFilePath(document.id) });
  await showFileDetails(page);
  await expect(page.getByText("Account off")).toBeVisible();
  await page.getByRole("button", { name: /^Replace/ }).click();

  const dialog = page.getByRole("dialog", { name: /^Replace/ });

  await dialog.getByLabel("Name").fill("New Member");
  await dialog.getByLabel("Email").fill(successor.email);
  await dialog.getByRole("button", { name: /^Replace/ }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(successor.email).first()).toBeVisible();
  await expect(page.getByText("Account off")).toBeHidden();

  const { token } = await findRecipient(signer.id);
  const anonymous = await newAnonymousApi();
  const filesOf = (link: string) => [
    `/api/files/token/${link}/envelopeItem/${item.id}`,
    `/api/files/token/${link}/envelopeItem/${item.id}/download`,
  ];

  for (const path of ["", "/complete", "/rejected", "/expired", "/waiting"]) {
    const response = await anonymous.get(`/sign/${signer.token}${path}`);

    expect(response.status(), `/sign${path}`).toBe(404);
  }

  for (const path of filesOf(signer.token)) {
    expect((await anonymous.get(path)).status(), path).toBeGreaterThanOrEqual(400);
  }

  for (const action of ["status", "items"] as const) {
    expect((await getSignRoute(anonymous, signer.token, action)).ok(), action).toBe(false);
  }

  for (const action of ["complete", "reject", "confirm", "csc", "access-auth-email"] as const) {
    const response = await postSignRoute(anonymous, signer.token, action, {
      envelopeId: document.id,
      reason: "Too late",
      type: "PASSWORD",
      password: "password",
    });

    expect(response.ok(), action).toBe(false);
  }

  const successorApi = await apiSignInAs(successor);
  const complete = async (confirmationId: string) =>
    await postSignRoute(successorApi, token, "complete", {
      envelopeId: document.id,
      confirmationId,
      agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
    });

  expect((await successorApi.get(filesOf(token)[0])).ok()).toBe(true);
  expect((await complete("made-up")).ok()).toBe(false);
  expect((await complete(await confirmSigningViaApi(successorApi, token))).ok()).toBe(true);
  expect((await findRecipient(signer.id)).signingStatus).toBe(SigningStatus.SIGNED);
});
