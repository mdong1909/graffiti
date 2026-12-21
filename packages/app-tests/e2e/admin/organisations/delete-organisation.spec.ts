import { DocumentStatus } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { envelopes, organisations, teams, users } from '@graffiti/db/schema';
import { seedBlankDocument } from '@graffiti/db/seed/documents';
import { seedOrganisationMembers } from '@graffiti/db/seed/organisations';
import { seedUser } from '@graffiti/db/seed/users';
import { eq, like } from 'drizzle-orm';
import type { Page } from '../../fixtures/test';
import { expect, test } from '../../fixtures/test';

import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { apiSignin, apiSignout } from '../../fixtures/authentication';
import { listDevInboxMessages, waitForDevInboxMessage } from '../../fixtures/dev-inbox';
import { waitForHydration } from '../../fixtures/hydration';

const waitForOrganisationToBeGone = async (organisationId: string) => {
  await expect
    .poll(
      async () => {
        const org = await db.query.organisations.findFirst({
          where: eq(organisations.id, organisationId),
          columns: {
            id: true,
          },
        });

        return org === undefined;
      },
      {
        message: `Organisation ${organisationId} was not removed`,
        timeout: 30_000,
        intervals: [250, 500, 1000],
      },
    )
    .toBe(true);
};

test.describe.configure({ mode: 'parallel' });

// ─── Happy path ──────────────────────────────────────────────────────────────

test('[ADMIN][DELETE_ORG]: admin can delete an organisation via the dialog', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/organisations/${organisation.id}`,
  });

  await waitForOrganisationPage(page);

  await expect(page.getByRole('heading', { name: 'Danger Zone' })).toBeVisible();

  // Open the dialog
  await page.getByRole('button', { name: 'Delete' }).first().click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  // The Delete submit button is initially enabled but submission should fail
  // until the confirmation text matches. Type it now.
  await dialog.getByRole('textbox').fill(`delete ${organisation.name}`);

  // The "send email to owner" checkbox should be checked by default.
  const emailCheckbox = dialog.getByRole('checkbox');
  await expect(emailCheckbox).toBeChecked();

  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();

  // Dialog closes on success
  await expect(dialog).not.toBeVisible({ timeout: 10_000 });

  // Background job completes and the org is removed
  await waitForOrganisationToBeGone(organisation.id);
});

// ─── Confirmation text validation ────────────────────────────────────────────

test('[ADMIN][DELETE_ORG]: typing the wrong confirmation text prevents deletion', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/organisations/${organisation.id}`,
  });

  await waitForOrganisationPage(page);

  await page.getByRole('button', { name: 'Delete' }).first().click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  // Type something that does NOT match.
  await dialog.getByRole('textbox').fill('delete wrong-name');

  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();

  // Validation message should appear and the dialog should stay open.
  await expect(dialog.getByText(/You must enter/)).toBeVisible();
  await expect(dialog).toBeVisible();

  // Org is still there.
  const stillExists = await db.query.organisations.findFirst({
    where: eq(organisations.id, organisation.id),
  });
  expect(stillExists).toBeDefined();
});

test('[ADMIN][DELETE_ORG]: empty confirmation text prevents deletion', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/organisations/${organisation.id}`,
  });

  await waitForOrganisationPage(page);

  await page.getByRole('button', { name: 'Delete' }).first().click();

  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();

  await expect(dialog.getByText(/You must enter/)).toBeVisible();
  await expect(dialog).toBeVisible();

  const stillExists = await db.query.organisations.findFirst({
    where: eq(organisations.id, organisation.id),
  });
  expect(stillExists).toBeDefined();
});

// ─── Cancel ──────────────────────────────────────────────────────────────────

test('[ADMIN][DELETE_ORG]: clicking Cancel closes the dialog without deleting', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/organisations/${organisation.id}`,
  });

  await waitForOrganisationPage(page);

  await page.getByRole('button', { name: 'Delete' }).first().click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  // Fill in the correct text but cancel anyway.
  await dialog.getByRole('textbox').fill(`delete ${organisation.name}`);
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await expect(dialog).not.toBeVisible();

  // Org still there.
  const stillExists = await db.query.organisations.findFirst({
    where: eq(organisations.id, organisation.id),
  });
  expect(stillExists).toBeDefined();
});

// ─── Email checkbox ──────────────────────────────────────────────────────────

test('[ADMIN][DELETE_ORG]: email checkbox can be unchecked, the owner gets no email', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/organisations/${organisation.id}`,
  });

  await waitForOrganisationPage(page);

  await page.getByRole('button', { name: 'Delete' }).first().click();

  const dialog = page.getByRole('dialog');
  const emailCheckbox = dialog.getByRole('checkbox');

  // Default is checked.
  await expect(emailCheckbox).toBeChecked();

  // Uncheck it.
  await emailCheckbox.click();
  await expect(emailCheckbox).not.toBeChecked();

  await dialog.getByRole('textbox').fill(`delete ${organisation.name}`);
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();

  await expect(dialog).not.toBeVisible({ timeout: 10_000 });

  await waitForOrganisationToBeGone(organisation.id);

  const messages = await listDevInboxMessages();
  expect(messages.filter((message) => message.to.includes(owner.email))).toHaveLength(0);
});

// ─── Documents are orphaned, not deleted ─────────────────────────────────────

test('[ADMIN][DELETE_ORG]: envelopes authored by owner and members are orphaned, drafts are removed', async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, organisation, team } = await seedUser({ isPersonalOrganisation: false });

  // Add two organisation members who will author their own envelopes.
  const [memberUser, managerUser] = await seedOrganisationMembers({
    organisationId: organisation.id,
    members: [{ organisationRole: 'MEMBER' }, { organisationRole: 'MANAGER' }],
  });

  // ── Owner-authored envelopes ──────────────────────────────────────────────
  const ownerCompleted = await seedBlankDocument(owner, team.id, { key: 'owner-completed' });
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.COMPLETED,
    })
    .where(eq(envelopes.id, ownerCompleted.id));

  const ownerPending = await seedBlankDocument(owner, team.id, { key: 'owner-pending' });
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.PENDING,
    })
    .where(eq(envelopes.id, ownerPending.id));

  const ownerDraft = await seedBlankDocument(owner, team.id, { key: 'owner-draft' });

  // ── Member-authored envelopes ─────────────────────────────────────────────
  const memberCompleted = await seedBlankDocument(memberUser, team.id, { key: 'member-completed' });
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.COMPLETED,
    })
    .where(eq(envelopes.id, memberCompleted.id));

  const memberPending = await seedBlankDocument(memberUser, team.id, { key: 'member-pending' });
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.PENDING,
    })
    .where(eq(envelopes.id, memberPending.id));

  const memberDraft = await seedBlankDocument(memberUser, team.id, { key: 'member-draft' });

  // ── Manager-authored envelope (third author for good measure) ─────────────
  const managerRejected = await seedBlankDocument(managerUser, team.id, { key: 'manager-rejected' });
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.REJECTED,
    })
    .where(eq(envelopes.id, managerRejected.id));

  // Sanity check: before deletion all 7 envelopes belong to the team and
  // retain their original authors.
  const beforeCount = await db.$count(envelopes, eq(envelopes.teamId, team.id));
  expect(beforeCount).toBe(7);

  // ── Trigger the deletion via the admin UI ─────────────────────────────────
  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/organisations/${organisation.id}`,
  });

  await waitForOrganisationPage(page);

  await page.getByRole('button', { name: 'Delete' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill(`delete ${organisation.name}`);
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(dialog).not.toBeVisible({ timeout: 10_000 });

  await waitForOrganisationToBeGone(organisation.id);

  // The deleted-account service account is where orphaned envelopes land.
  const deletedAccount = await db.query.users.findFirst({
    where: like(users.email, 'deleted-account@%'),
    columns: {
      id: true,
    },
    with: {
      ownedOrganisations: {
        columns: {},
        with: {
          teams: {
            columns: {
              id: true,
            },
          },
        },
      },
    },
  });

  if (!deletedAccount) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'deleted-account user not found' });
  }
  const deletedAccountTeamId = deletedAccount.ownedOrganisations[0].teams[0].id;

  // ── Owner-authored envelopes ──────────────────────────────────────────────
  // Completed/pending: orphaned (reparented to service account + deletedAt set).
  for (const original of [ownerCompleted, ownerPending]) {
    const after = await db.query.envelopes.findFirst({
      where: eq(envelopes.id, original.id),
      columns: {
        id: true,
        teamId: true,
        userId: true,
        deletedAt: true,
      },
    });
    expect(after, `owner envelope ${original.id} should survive as orphan`).toBeDefined();
    expect(after?.teamId).toBe(deletedAccountTeamId);
    expect(after?.userId).toBe(deletedAccount.id);
    expect(after?.deletedAt).not.toBeNull();
  }

  // Draft: hard-deleted because orphan only re-parents PENDING/REJECTED/COMPLETED.
  const ownerDraftAfter = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, ownerDraft.id),
    columns: {
      id: true,
    },
  });
  expect(ownerDraftAfter, 'owner draft should be hard-deleted').toBeUndefined();

  // ── Member-authored envelopes (the critical case) ─────────────────────────
  // The orphan logic filters by teamId only — NOT by userId — so member-authored
  // envelopes must be orphaned just like the owner's.
  for (const original of [memberCompleted, memberPending]) {
    const after = await db.query.envelopes.findFirst({
      where: eq(envelopes.id, original.id),
      columns: {
        id: true,
        teamId: true,
        userId: true,
        deletedAt: true,
      },
    });
    expect(after, `member envelope ${original.id} should survive as orphan`).toBeDefined();
    expect(after?.teamId).toBe(deletedAccountTeamId);
    expect(after?.userId).toBe(deletedAccount.id);
    expect(after?.deletedAt).not.toBeNull();
  }

  const memberDraftAfter = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, memberDraft.id),
    columns: {
      id: true,
    },
  });
  expect(memberDraftAfter, 'member draft should be hard-deleted').toBeUndefined();

  // ── Manager-authored rejected envelope: also orphaned ─────────────────────
  const managerRejectedAfter = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, managerRejected.id),
    columns: {
      id: true,
      teamId: true,
      userId: true,
      deletedAt: true,
    },
  });
  expect(managerRejectedAfter).toBeDefined();
  expect(managerRejectedAfter?.teamId).toBe(deletedAccountTeamId);
  expect(managerRejectedAfter?.userId).toBe(deletedAccount.id);

  // ── Original team is gone, member users still exist ───────────────────────
  const teamAfter = await db.query.teams.findFirst({
    where: eq(teams.id, team.id),
  });
  expect(teamAfter).toBeUndefined();

  // No envelope should reference the now-deleted team.
  const orphanedToOldTeam = await db.$count(envelopes, eq(envelopes.teamId, team.id));
  expect(orphanedToOldTeam).toBe(0);

  // The owner and members survive — only the org is deleted, not the users.
  const ownerAfter = await db.query.users.findFirst({
    where: eq(users.id, owner.id),
  });
  const memberAfter = await db.query.users.findFirst({
    where: eq(users.id, memberUser.id),
  });
  const managerAfter = await db.query.users.findFirst({
    where: eq(users.id, managerUser.id),
  });
  expect(ownerAfter).toBeDefined();
  expect(memberAfter).toBeDefined();
  expect(managerAfter).toBeDefined();
});

// ─── Owner can no longer access the deleted organisation ─────────────────────

test('[ADMIN][DELETE_ORG]: the original owner loses access after deletion', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/organisations/${organisation.id}`,
  });

  await waitForOrganisationPage(page);

  await page.getByRole('button', { name: 'Delete' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill(`delete ${organisation.name}`);
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(dialog).not.toBeVisible({ timeout: 10_000 });

  await waitForOrganisationToBeGone(organisation.id);

  // Sign in as the original owner and confirm they can no longer reach the
  // organisation settings page.
  await apiSignout({ page });

  await apiSignin({
    page,
    email: owner.email,
    redirectPath: `/o/${organisation.url}/settings/general`,
  });

  // They should NOT see the organisation settings heading for this org.
  await expect(page.getByText('Organisation Settings')).not.toBeVisible();
});

// ─── Access control: UI ──────────────────────────────────────────────────────

test('[ADMIN][DELETE_ORG]: non-admin user cannot access /admin/organisations/$id', async ({ page }) => {
  const { user: nonAdminUser } = await seedUser({ isAdmin: false });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  await apiSignin({
    page,
    email: nonAdminUser.email,
    redirectPath: `/admin/organisations/${organisation.id}`,
  });

  // The admin layout loader redirects non-admins to "/". They must not see the
  // admin panel or any Delete affordance.
  await expect(page).not.toHaveURL(/\/admin/);
  await expect(page.getByRole('heading', { name: 'Danger Zone' })).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete' })).not.toBeVisible();

  // The org must still exist.
  const stillExists = await db.query.organisations.findFirst({
    where: eq(organisations.id, organisation.id),
  });
  expect(stillExists).toBeDefined();
});

test('[ADMIN][DELETE_ORG]: unauthenticated user cannot access /admin/organisations/$id', async ({ page }) => {
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  // No apiSignin call. Navigate directly.
  await page.goto(`/admin/organisations/${organisation.id}`);

  // Unauthenticated requests should be redirected away from any /admin/* route.
  await expect(page).not.toHaveURL(new RegExp(`/admin/organisations/${organisation.id}`));
  await expect(page.getByRole('heading', { name: 'Danger Zone' })).not.toBeVisible();

  const stillExists = await db.query.organisations.findFirst({
    where: eq(organisations.id, organisation.id),
  });
  expect(stillExists).toBeDefined();
});

// ─── Belt-and-braces: organisation owner (without admin role) can't use it ──

test('[ADMIN][DELETE_ORG]: an organisation owner without admin role cannot reach the admin delete UI', async ({
  page,
}) => {
  const { user: owner, organisation } = await seedUser({ isPersonalOrganisation: false });

  // Confirm the owner is NOT an admin (sanity check on the seed).
  expect(owner.role).not.toContain('admin');

  await apiSignin({
    page,
    email: owner.email,
    redirectPath: `/admin/organisations/${organisation.id}`,
  });

  await expect(page.getByRole('heading', { name: 'Danger Zone' })).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete' })).not.toBeVisible();

  const stillExists = await db.query.organisations.findFirst({
    where: eq(organisations.id, organisation.id),
  });
  expect(stillExists).toBeDefined();
});

// ─── Org with multiple members triggers email to the OWNER only ─────────────

test('[ADMIN][DELETE_ORG]: the organisation owner gets the email notification', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, organisation } = await seedUser({ isPersonalOrganisation: false });

  await seedOrganisationMembers({
    organisationId: organisation.id,
    members: [{ organisationRole: 'MEMBER' }, { organisationRole: 'ADMIN' }, { organisationRole: 'MANAGER' }],
  });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/organisations/${organisation.id}`,
  });

  await waitForOrganisationPage(page);

  await page.getByRole('button', { name: 'Delete' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill(`delete ${organisation.name}`);
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(dialog).not.toBeVisible({ timeout: 10_000 });

  await waitForDevInboxMessage({ to: owner.email });

  await waitForOrganisationToBeGone(organisation.id);

  // Owner user record itself is NOT deleted — only the org.
  const ownerStillExists = await db.query.users.findFirst({
    where: eq(users.id, owner.id),
  });
  expect(ownerStillExists).toBeDefined();
});

// ─── EnvelopeType.TEMPLATE is also cleaned up via orphan flow ───────────────

// The page renders on the server, so its buttons show before React can handle a click on them.
const waitForOrganisationPage = async (page: Page) => {
  await waitForHydration(page, 'table button');
};
