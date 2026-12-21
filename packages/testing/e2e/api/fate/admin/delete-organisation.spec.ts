import { db } from '@graffiti/db/node';
import { organisations } from '@graffiti/db/schema';
import { seedUser } from '@graffiti/db/seed/users';
import type { APIRequestContext } from '@playwright/test';
import { eq } from 'drizzle-orm';
import type { Page } from '../../../fixtures/test';
import { expect, test } from '../../../fixtures/test';

import { newAnonymousApi } from '../../../fixtures/api-contexts';
import { apiSignin } from '../../../fixtures/authentication';
import { callFate } from '../../../fixtures/fate';

test.describe.configure({ mode: 'parallel' });

const findOrganisation = async (organisationId: string) =>
  await db.query.organisations.findFirst({
    where: eq(organisations.id, organisationId),
  });

const callDeleteOrganisation = async (page: Page | APIRequestContext, input: unknown) =>
  await callFate(page, {
    kind: 'mutation',
    name: 'adminOrganisation.delete',
    input,
    select: ['id'],
  });

test('[ADMIN][FATE][DELETE_ORG]: unauthenticated request is rejected', async () => {
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  const result = await callDeleteOrganisation(await newAnonymousApi(), {
    organisationId: organisation.id,
    organisationName: organisation.name,
    sendEmailToOwner: true,
  });

  expect(result).toMatchObject({
    ok: false,
    error: {
      code: 'UNAUTHORIZED',
    },
  });

  expect(await findOrganisation(organisation.id)).toBeDefined();
});

test('[ADMIN][FATE][DELETE_ORG]: non-admin authenticated user is rejected', async ({ page }) => {
  const { user: nonAdminUser } = await seedUser({ isAdmin: false });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({ page, email: nonAdminUser.email, redirectPath: null });

  const result = await callDeleteOrganisation(page, {
    organisationId: organisation.id,
    organisationName: organisation.name,
    sendEmailToOwner: true,
  });

  expect(result).toMatchObject({
    ok: false,
    error: {
      code: 'UNAUTHORIZED',
    },
  });

  expect(await findOrganisation(organisation.id)).toBeDefined();
});

test('[ADMIN][FATE][DELETE_ORG]: organisation owner (non-admin) cannot delete their own org via the admin mutation', async ({
  page,
}) => {
  // Owners can delete through the regular organisation delete, but the admin mutation must refuse them too.
  const { user: owner, organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({ page, email: owner.email, redirectPath: null });

  const result = await callDeleteOrganisation(page, {
    organisationId: organisation.id,
    organisationName: organisation.name,
    sendEmailToOwner: true,
  });

  expect(result).toMatchObject({
    ok: false,
    error: {
      code: 'UNAUTHORIZED',
    },
  });

  expect(await findOrganisation(organisation.id)).toBeDefined();
});

test('[ADMIN][FATE][DELETE_ORG]: admin call with mismatched name is rejected and org is preserved', async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const result = await callDeleteOrganisation(page, {
    organisationId: organisation.id,
    organisationName: `${organisation.name}-WRONG`,
    sendEmailToOwner: true,
  });

  expect(result).toMatchObject({
    ok: false,
    error: {
      message: 'Organisation name does not match',
    },
  });

  expect(await findOrganisation(organisation.id)).toBeDefined();
});

test('[ADMIN][FATE][DELETE_ORG]: admin call against non-existent organisation returns NOT_FOUND', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const result = await callDeleteOrganisation(page, {
    organisationId: 'org_does-not-exist-1234567890',
    organisationName: 'Anything',
    sendEmailToOwner: true,
  });

  expect(result).toMatchObject({
    ok: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Organisation not found',
    },
  });
});

test('[ADMIN][FATE][DELETE_ORG]: malformed input is rejected', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const result = await callDeleteOrganisation(page, {
    organisationId: 'whatever',
  });

  expect(result).toMatchObject({
    ok: false,
    error: {
      code: 'VALIDATION_ERROR',
    },
  });
});

test('[ADMIN][FATE][DELETE_ORG]: admin can delete an organisation', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const result = await callDeleteOrganisation(page, {
    organisationId: organisation.id,
    organisationName: organisation.name,
    sendEmailToOwner: false,
  });

  expect(result).toMatchObject({
    ok: true,
  });

  // The deletion runs in a Workflow, so wait for the organisation to go.
  await expect
    .poll(async () => await findOrganisation(organisation.id), { timeout: 30_000, intervals: [250, 500, 1000] })
    .toBeUndefined();
});

test('[ADMIN][FATE][DELETE_ORG]: a second delete after deletion answers NOT_FOUND', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const input = {
    organisationId: organisation.id,
    organisationName: organisation.name,
    sendEmailToOwner: false,
  };

  expect(await callDeleteOrganisation(page, input)).toMatchObject({
    ok: true,
  });

  await expect
    .poll(async () => (await findOrganisation(organisation.id)) === undefined, {
      timeout: 30_000,
      intervals: [250, 500, 1000],
    })
    .toBe(true);

  expect(await callDeleteOrganisation(page, input)).toMatchObject({
    ok: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Organisation not found',
    },
  });
});
