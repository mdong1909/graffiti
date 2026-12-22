import { seedPendingDocument } from "@db/seed/documents";
import { seedNonAdmin } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import type { APIRequestContext } from "@playwright/test";

import { newAnonymousApi } from "../../../fixtures/api-contexts";
import { getAppUrl } from "../../../fixtures/app-url";
import { apiSignin } from "../../../fixtures/authentication";
import type { Page } from "../../../fixtures/test";
import { expect, test } from "../../../fixtures/test";

test.describe.configure({ mode: "parallel" });

const seedDocument = async () => {
  const { user: owner, team } = await seedUser();

  return await seedPendingDocument(owner, team.id, ["recipient@test.graffiti.test"]);
};

const downloadAuditLog = async (api: APIRequestContext | Page, envelopeId: string) => {
  const request = "context" in api ? api.context().request : api;

  return await request.get(`${getAppUrl()}/api/admin/envelopes/${envelopeId}/audit-log.pdf`);
};

test("[ADMIN][AUDIT_LOG]: a signed-out caller is refused the download", async () => {
  const document = await seedDocument();
  const api = await newAnonymousApi();

  expect((await downloadAuditLog(api, document.id)).status()).toBe(401);

  await api.dispose();
});

test("[ADMIN][AUDIT_LOG]: a signed-in non-admin is refused the download", async ({ page }) => {
  const document = await seedDocument();
  const { user: nonAdmin } = await seedNonAdmin();

  await apiSignin({ page, email: nonAdmin.email, redirectPath: null });

  expect((await downloadAuditLog(page, document.id)).status()).toBe(401);
});

test("[ADMIN][AUDIT_LOG]: an admin downloads any document audit log as a PDF file", async ({
  page,
}) => {
  const document = await seedDocument();
  const { user: admin } = await seedUser();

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
