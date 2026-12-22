import { db } from "@graffiti/db/node";
import { envelopes, recipients } from "@graffiti/db/schema";
import { seedPendingDocument } from "@graffiti/db/seed/documents";
import { seedUser } from "@graffiti/db/seed/users";
import type { APIRequestContext } from "@playwright/test";
import { eq } from "drizzle-orm";

import { newAnonymousApi } from "../../../fixtures/api-contexts";
import { getAppUrl } from "../../../fixtures/app-url";
import { apiSignin } from "../../../fixtures/authentication";
import { callFate } from "../../../fixtures/fate";
import type { Page } from "../../../fixtures/test";
import { expect, test } from "../../../fixtures/test";

test.describe.configure({ mode: "parallel" });

const seedDocument = async () => {
  const { user: owner, team } = await seedUser();

  return await seedPendingDocument(owner, team.id, ["recipient@test.graffiti.test"]);
};

const adminOperations = (
  envelopeId: string,
  recipientId: number,
): Array<Parameters<typeof callFate>[1]> => [
  {
    kind: "query",
    name: "adminDocuments",
    args: {
      query: envelopeId,
    },
    select: ["id", "count"],
  },
  {
    kind: "query",
    name: "adminUnsealedDocuments",
    args: {},
    select: ["id", "count"],
  },
  {
    kind: "query",
    name: "adminDocumentAuditLogs",
    args: {
      envelopeId,
    },
    select: ["id", "count", "auditLogs.auditLog"],
  },
  {
    kind: "mutation",
    name: "adminDocument.reseal",
    input: {
      id: envelopeId,
    },
    select: ["id"],
  },
  {
    kind: "mutation",
    name: "adminDocument.delete",
    input: {
      id: envelopeId,
      reason: "Taken over",
    },
    select: ["id"],
  },
  {
    kind: "mutation",
    name: "adminRecipient.update",
    input: {
      id: recipientId,
      name: "Taken over",
    },
    select: ["id"],
  },
  {
    kind: "mutation",
    name: "adminRecipient.delete",
    input: {
      id: recipientId,
      reason: "Taken over",
    },
    select: ["id"],
  },
];

const downloadAuditLog = async (api: APIRequestContext | Page, envelopeId: string) => {
  const request = "context" in api ? api.context().request : api;

  return await request.get(`${getAppUrl()}/api/admin/envelopes/${envelopeId}/audit-log.pdf`);
};

const expectUntouched = async (envelopeId: string, recipientId: number) => {
  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
  });

  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.id, recipientId),
  });

  expect(envelope?.deletedAt).toBeNull();
  expect(recipient?.name).not.toBe("Taken over");
};

test("[ADMIN][FATE][DOCUMENTS]: a signed-out caller is refused every admin document read, change and download", async () => {
  const document = await seedDocument();
  const [recipient] = document.recipients;
  const api = await newAnonymousApi();

  for (const operation of adminOperations(document.id, recipient.id)) {
    const result = await callFate(api, operation);

    expect(result, operation.name).toMatchObject({
      ok: false,
      error: {
        code: "UNAUTHORIZED",
      },
    });
  }

  const download = await downloadAuditLog(api, document.id);

  expect(download.status()).toBe(401);

  await expectUntouched(document.id, recipient.id);
});

test("[ADMIN][FATE][DOCUMENTS]: a signed-in non-admin is refused every admin document read, change and download", async ({
  page,
}) => {
  const document = await seedDocument();
  const [recipient] = document.recipients;
  const { user: nonAdmin } = await seedUser({ isAdmin: false });

  await apiSignin({ page, email: nonAdmin.email, redirectPath: null });

  for (const operation of adminOperations(document.id, recipient.id)) {
    const result = await callFate(page, operation);

    expect(result, operation.name).toMatchObject({
      ok: false,
      error: {
        code: "UNAUTHORIZED",
      },
    });
  }

  const download = await downloadAuditLog(page, document.id);

  expect(download.status()).toBe(401);

  await expectUntouched(document.id, recipient.id);
});

test("[ADMIN][FATE][DOCUMENTS]: an admin downloads any document audit log as a PDF file", async ({
  page,
}) => {
  const document = await seedDocument();
  const { user: admin } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: admin.email, redirectPath: null });

  const download = await downloadAuditLog(page, document.id);

  expect(download.status()).toBe(200);
  expect(download.headers()["x-ratelimit-limit"]).toBe("100");
  expect(download.headers()["content-type"]).toBe("application/pdf");
  expect(download.headers()["content-disposition"]).toContain("attachment");
  expect(download.headers()["content-disposition"]).toContain("Audit Logs.pdf");
  expect((await download.body()).subarray(0, 5).toString()).toBe("%PDF-");

  const missing = await downloadAuditLog(page, "envelope_doesnotexist");

  expect(missing.status()).toBe(404);
});
