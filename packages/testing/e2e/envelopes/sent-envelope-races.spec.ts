import { db } from "@db/client";
import { envelopes, fields, recipients } from "@db/schema/index";
import { seedBlankDocument, seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedTeamMember } from "@db/seed/teams";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import {
  DocumentStatus,
  FieldType,
  RecipientRole,
  SigningStatus,
  TeamMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { eq, sql } from "drizzle-orm";

import { newAdminApi, newAnonymousApi } from "../fixtures/api-contexts";
import { apiSignInAs } from "../fixtures/api-seeds";
import { apiSignin } from "../fixtures/authentication";
import { callFate } from "../fixtures/fate";
import { confirmSigningViaApi, getSignRoute, postSignRoute } from "../fixtures/signing";
import { appErrorCodeOf } from "../fixtures/teams";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Starts `request` while another transaction holds the envelope, makes `change` once the request is waiting for it, and
 * commits: the request has read the old state and gets the lock on the new one.
 */
const requestDuring = async <T>(
  envelopeId: string,
  request: () => Promise<T>,
  change: (tx: Tx) => Promise<void>,
) => {
  const { waiting } = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT 1 FROM "Envelope" WHERE "id" = ${envelopeId} FOR UPDATE`);

    const { rows: own } = await tx.execute<{ pid: number }>(sql`SELECT pg_backend_pid() AS "pid"`);
    // In an object, so that returning it doesn't wait for the answer before the commit.
    const pending = { waiting: request() };

    await expect
      .poll(async () => {
        const { rows } = await db.execute(
          sql`SELECT 1 FROM pg_stat_activity WHERE ${own[0].pid} = ANY(pg_blocking_pids(pid))`,
        );

        return rows.length;
      })
      .toBeGreaterThan(0);

    await change(tx);

    return pending;
  });

  return await waiting;
};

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
          teamId: team.id,
          envelopeId: draft.id,
          envelopeType: "DOCUMENT",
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
      teamId: team.id,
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
    teamId: team.id,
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
  const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });
  const leaver = await seedTeamMember({
    teamId: team.id,
    role: TeamMemberRole.COUNCIL,
    name: "Former Member",
  });
  const successor = await seedTeamMember({
    teamId: team.id,
    role: TeamMemberRole.COUNCIL,
    name: "New Member",
  });
  const { document, recipients: signers } = await seedPendingDocumentWithFullFields({
    owner,
    teamId: team.id,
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

  await apiSignin({ page, email: agent.email, redirectPath: `/esignature/${document.id}` });
  await expect(page.getByText("Account off")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Replace/ })).toHaveCount(0);

  // No screen offers this, but the server still does it.
  await callFate(await apiSignInAs(agent), {
    kind: "mutation",
    name: "envelope.replaceSigner",
    input: {
      teamId: team.id,
      envelopeId: document.id,
      recipientId: signer.id,
      name: "New Member",
      email: successor.email,
    },
    select: ["id"],
  });

  await page.reload();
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

  for (const path of [`/report/${signer.token}`, ...filesOf(signer.token)]) {
    expect((await anonymous.get(path)).status(), path).toBeGreaterThanOrEqual(400);
  }

  for (const action of ["status", "items", "attachments"] as const) {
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
  const complete = async (confirmationId?: string) =>
    await postSignRoute(successorApi, token, "complete", {
      envelopeId: document.id,
      confirmationId,
    });

  expect((await successorApi.get(filesOf(token)[0])).ok()).toBe(true);
  expect((await complete()).ok()).toBe(false);
  expect((await complete(await confirmSigningViaApi(successorApi, token))).ok()).toBe(true);
  expect((await findRecipient(signer.id)).signingStatus).toBe(SigningStatus.SIGNED);
});
