import { db } from '@graffiti/db/node';
import { organisations } from '@graffiti/db/schema';
import { seedUser } from '@graffiti/db/seed/users';
import { eq } from 'drizzle-orm';
import { getAppUrl } from '../../../fixtures/app-url';
import type { Page } from '../../../fixtures/test';
import { expect, test } from '../../../fixtures/test';

import { apiSignin, WEBAPP_ORIGIN_HEADERS } from '../../../fixtures/authentication';

const WEBAPP_BASE_URL = getAppUrl();

test.describe.configure({ mode: 'parallel' });

const findOrganisation = async (organisationId: string) =>
  await db.query.organisations.findFirst({
    where: eq(organisations.id, organisationId),
  });

const callDeleteOrganisation = async (
  page: Page,
  input: {
    organisationId: string;
    organisationName: string;
    sendEmailToOwner: boolean;
  },
) => {
  return await page.context().request.post(`${WEBAPP_BASE_URL}/api/trpc/admin.organisation.delete`, {
    headers: { ...WEBAPP_ORIGIN_HEADERS, 'content-type': 'application/json' },
    data: JSON.stringify({ json: input }),
  });
};

// ─── Access control ──────────────────────────────────────────────────────────

test('[ADMIN][TRPC][DELETE_ORG]: unauthenticated request is rejected with 401', async ({ page }) => {
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  // No sign-in.
  const res = await callDeleteOrganisation(page, {
    organisationId: organisation.id,
    organisationName: organisation.name,
    sendEmailToOwner: true,
  });

  expect(res.ok()).toBeFalsy();
  expect(res.status()).toBe(401);

  // Org must still exist.
  const stillExists = await findOrganisation(organisation.id);
  expect(stillExists).toBeDefined();
});

test('[ADMIN][TRPC][DELETE_ORG]: non-admin authenticated user is rejected with 401', async ({ page }) => {
  const { user: nonAdminUser } = await seedUser({ isAdmin: false });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({ page, email: nonAdminUser.email });

  const res = await callDeleteOrganisation(page, {
    organisationId: organisation.id,
    organisationName: organisation.name,
    sendEmailToOwner: true,
  });

  expect(res.ok()).toBeFalsy();
  expect(res.status()).toBe(401);

  const stillExists = await findOrganisation(organisation.id);
  expect(stillExists).toBeDefined();
});

test('[ADMIN][TRPC][DELETE_ORG]: organisation owner (non-admin) cannot delete their own org via admin route', async ({
  page,
}) => {
  // Owners can delete via the regular organisation.delete endpoint, but the
  // ADMIN endpoint must reject them too.
  const { user: owner, organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({ page, email: owner.email });

  const res = await callDeleteOrganisation(page, {
    organisationId: organisation.id,
    organisationName: organisation.name,
    sendEmailToOwner: true,
  });

  expect(res.ok()).toBeFalsy();
  expect(res.status()).toBe(401);

  const stillExists = await findOrganisation(organisation.id);
  expect(stillExists).toBeDefined();
});

// ─── Validation ──────────────────────────────────────────────────────────────

test('[ADMIN][TRPC][DELETE_ORG]: admin call with mismatched name is rejected and org is preserved', async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({ page, email: adminUser.email });

  const res = await callDeleteOrganisation(page, {
    organisationId: organisation.id,
    organisationName: `${organisation.name}-WRONG`,
    sendEmailToOwner: true,
  });

  expect(res.ok()).toBeFalsy();

  // Body should contain INVALID_REQUEST error.
  const body = await res.text();
  expect(body).toContain('does not match');

  const stillExists = await findOrganisation(organisation.id);
  expect(stillExists).toBeDefined();
});

test('[ADMIN][TRPC][DELETE_ORG]: admin call against non-existent organisation returns NOT_FOUND', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: adminUser.email });

  const res = await callDeleteOrganisation(page, {
    organisationId: 'org_does-not-exist-1234567890',
    organisationName: 'Anything',
    sendEmailToOwner: true,
  });

  expect(res.ok()).toBeFalsy();

  const body = await res.text();
  expect(body).toContain('Organisation not found');
});

test('[ADMIN][TRPC][DELETE_ORG]: zod schema rejects malformed input', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: adminUser.email });

  // Missing organisationName and sendEmailToOwner.
  const res = await page.context().request.post(`${WEBAPP_BASE_URL}/api/trpc/admin.organisation.delete`, {
    headers: { ...WEBAPP_ORIGIN_HEADERS, 'content-type': 'application/json' },
    data: JSON.stringify({ json: { organisationId: 'whatever' } }),
  });

  expect(res.ok()).toBeFalsy();
  // Zod validation failures surface as 400 from tRPC.
  expect([400, 422]).toContain(res.status());
});

// ─── Happy path via tRPC (admin) ────────────────────────────────────────────

test('[ADMIN][TRPC][DELETE_ORG]: admin can delete via the tRPC endpoint directly', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({ page, email: adminUser.email });

  const res = await callDeleteOrganisation(page, {
    organisationId: organisation.id,
    organisationName: organisation.name,
    sendEmailToOwner: false,
  });

  expect(res.ok()).toBeTruthy();

  // The deletion runs in a Workflow, so wait for the organisation to go.
  await expect
    .poll(async () => await findOrganisation(organisation.id), { timeout: 30_000, intervals: [250, 500, 1000] })
    .toBeUndefined();
});

// ─── Idempotency: calling delete twice does not throw ───────────────────────

test('[ADMIN][TRPC][DELETE_ORG]: a second delete call after deletion is harmless (NOT_FOUND or no-op)', async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({ page, email: adminUser.email });

  // First call succeeds.
  const first = await callDeleteOrganisation(page, {
    organisationId: organisation.id,
    organisationName: organisation.name,
    sendEmailToOwner: false,
  });
  expect(first.ok()).toBeTruthy();

  // Wait for the deletion to actually happen.
  await expect
    .poll(
      async () => {
        const org = await findOrganisation(organisation.id);
        return org === undefined;
      },
      { timeout: 30_000, intervals: [250, 500, 1000] },
    )
    .toBe(true);

  // Second call: the org no longer exists, so the route should fail with
  // NOT_FOUND. It must NOT 500.
  const second = await callDeleteOrganisation(page, {
    organisationId: organisation.id,
    organisationName: organisation.name,
    sendEmailToOwner: false,
  });
  expect(second.ok()).toBeFalsy();
  expect(second.status()).not.toBe(500);

  const body = await second.text();
  expect(body).toContain('Organisation not found');
});
