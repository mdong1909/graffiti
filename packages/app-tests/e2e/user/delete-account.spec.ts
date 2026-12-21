import { DocumentStatus, EnvelopeType } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { seedBlankDocument } from '@graffiti/db/seed/documents';
import { seedOrganisationMembers } from '@graffiti/db/seed/organisations';
import { seedUser } from '@graffiti/db/seed/users';
import type { User } from '@graffiti/db/types';
import { nanoid } from '@graffiti/lib/universal/id';
import { getAppUrl } from '../fixtures/app-url';
import type { Page } from '../fixtures/test';
import { expect, test } from '../fixtures/test';

import { accounts, envelopes, organisations, teams, users } from '@graffiti/db/schema';
import { assertFound } from '@graffiti/db/seed/utils';
import { eq, like, sql } from 'drizzle-orm';
import { apiSignin } from '../fixtures/authentication';

test.describe.configure({ mode: 'parallel' });

const WEBAPP_BASE_URL = getAppUrl();

/**
 * The deleted-account service account is where orphaned DOCUMENT envelopes land
 * when the team/org they belong to is torn down. It is created by a migration so
 * it always exists in the test database.
 */
const getDeletedServiceAccount = async () => {
  const deletedAccount = assertFound(
    await db.query.users.findFirst({
      where: like(users.email, 'deleted-account@%'),
      columns: {
        id: true,
      },
      with: {
        ownedOrganisations: {
          with: {
            teams: {
              columns: {
                id: true,
              },
            },
          },
        },
      },
    }),
    'deleted account',
  );

  return {
    id: deletedAccount.id,
    teamId: deletedAccount.ownedOrganisations[0].teams[0].id,
  };
};

/**
 * Drives the account deletion through the settings UI, exactly as a user would.
 * Returns once the app has redirected to the sign-in page (deletion is performed
 * synchronously by the `profile.deleteAccount` mutation before the redirect).
 */
const deleteAccountViaUi = async (page: Page, email: string) => {
  await apiSignin({ page, email, redirectPath: '/settings' });

  await page.getByRole('button', { name: 'Delete Account' }).click();
  await page.getByLabel('Confirm Email').fill(email);

  await expect(page.getByRole('button', { name: 'Confirm Deletion' })).not.toBeDisabled();
  await page.getByRole('button', { name: 'Confirm Deletion' }).click();

  await page.waitForURL(`${WEBAPP_BASE_URL}/signin`);
};

const seedDocumentWithStatus = async (sender: User, teamId: number, key: string, status: DocumentStatus) => {
  const document = await seedBlankDocument(sender, teamId, { key });

  if (status !== DocumentStatus.DRAFT) {
    await db.update(envelopes).set({ status }).where(eq(envelopes.id, document.id));
  }

  return document;
};

const waitForOrganisationToBeGone = async (organisationId: string) => {
  await expect
    .poll(
      async () => {
        const org = await db.query.organisations.findFirst({
          where: eq(organisations.id, organisationId),
          columns: { id: true },
        });

        return org === undefined;
      },
      {
        message: `Organisation ${organisationId} was not removed after account deletion`,
        timeout: 15_000,
        intervals: [250, 500, 1000],
      },
    )
    .toBe(true);
};

// ─── Happy path: the basic flow still works ──────────────────────────────────

test('[USER] delete account', async ({ page }) => {
  const { user } = await seedUser();

  await deleteAccountViaUi(page, user.email);

  // Verify that the user no longer exists in the database.
  const deletedUser = await db.query.users.findFirst({
    where: eq(users.email, user.email),
  });

  expect(deletedUser).toBeUndefined();
});

// ─── Owned organisation: documents orphaned to the service account ───────────

test('[USER][DELETE_ACCOUNT]: owned org docs are orphaned to service account, drafts and templates removed', async ({
  page,
}) => {
  const { user, organisation, team } = await seedUser();

  // Inflight/completed DOCUMENT envelopes that must survive as orphans.
  const completed = await seedDocumentWithStatus(user, team.id, 'owned-completed', DocumentStatus.COMPLETED);
  const pending = await seedDocumentWithStatus(user, team.id, 'owned-pending', DocumentStatus.PENDING);
  const rejected = await seedDocumentWithStatus(user, team.id, 'owned-rejected', DocumentStatus.REJECTED);

  // A draft DOCUMENT — orphan only re-parents PENDING/REJECTED/COMPLETED, so it is hard-deleted.
  const draft = await seedDocumentWithStatus(user, team.id, 'owned-draft', DocumentStatus.DRAFT);

  // A TEMPLATE — orphan only re-parents DOCUMENT envelopes, so it is hard-deleted.
  const template = await seedBlankDocument(user, team.id, { key: 'owned-template' });
  await db.update(envelopes).set({ type: EnvelopeType.TEMPLATE }).where(eq(envelopes.id, template.id));

  expect(await db.$count(envelopes, eq(envelopes.teamId, team.id))).toBe(5);

  await deleteAccountViaUi(page, user.email);

  await waitForOrganisationToBeGone(organisation.id);

  const service = await getDeletedServiceAccount();

  // Completed/pending/rejected: re-parented to the service account + soft-deleted.
  for (const original of [completed, pending, rejected]) {
    const after = await db.query.envelopes.findFirst({
      where: eq(envelopes.id, original.id),
      columns: { id: true, teamId: true, userId: true, deletedAt: true },
    });

    expect(after, `envelope ${original.id} should survive as an orphan`).toBeDefined();
    expect(after?.teamId).toBe(service.teamId);
    expect(after?.userId).toBe(service.id);
    expect(after?.deletedAt).not.toBeNull();
  }

  // Draft + template are hard-deleted.
  expect(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, draft.id),
    }),
  ).toBeUndefined();
  expect(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, template.id),
    }),
  ).toBeUndefined();

  // The owned org, its team, and the user are gone. Nothing references the old team.
  expect(
    await db.query.organisations.findFirst({
      where: eq(organisations.id, organisation.id),
    }),
  ).toBeUndefined();
  expect(
    await db.query.teams.findFirst({
      where: eq(teams.id, team.id),
    }),
  ).toBeUndefined();
  expect(
    await db.query.users.findFirst({
      where: eq(users.id, user.id),
    }),
  ).toBeUndefined();
  expect(await db.$count(envelopes, eq(envelopes.teamId, team.id))).toBe(0);
});

// ─── Member of another org: documents transferred to the OWNER, not deleted ──

test('[USER][DELETE_ACCOUNT]: docs in orgs the user is a member of are transferred to the org owner', async ({
  page,
}) => {
  // Another org, owned by someone else, that the deleted user is merely a member of.
  const { user: ownerB, organisation: orgB, team: teamB } = await seedUser();

  // The account being deleted. They own their own (personal) org too.
  const { user: userA, organisation: orgA, team: teamA } = await seedUser();

  await seedOrganisationMembers({
    organisationId: orgB.id,
    members: [{ email: userA.email, name: userA.name ?? 'User A', organisationRole: 'MEMBER' }],
  });

  // userA authors envelopes inside orgB's team (both completed and draft).
  const memberCompleted = await seedDocumentWithStatus(userA, teamB.id, 'member-completed', DocumentStatus.COMPLETED);
  const memberDraft = await seedDocumentWithStatus(userA, teamB.id, 'member-draft', DocumentStatus.DRAFT);

  // userA also has a completed doc in their OWN org (should orphan to service account).
  const ownedCompleted = await seedDocumentWithStatus(userA, teamA.id, 'owned-completed', DocumentStatus.COMPLETED);

  await deleteAccountViaUi(page, userA.email);

  await waitForOrganisationToBeGone(orgA.id);

  const service = await getDeletedServiceAccount();

  // Member-org envelopes — regardless of status — are reassigned to orgB's owner,
  // stay in orgB's team, and are NOT soft-deleted.
  for (const original of [memberCompleted, memberDraft]) {
    const after = await db.query.envelopes.findFirst({
      where: eq(envelopes.id, original.id),
      columns: { id: true, teamId: true, userId: true, deletedAt: true },
    });

    expect(after, `member envelope ${original.id} should be transferred, not deleted`).toBeDefined();
    expect(after?.teamId).toBe(teamB.id);
    expect(after?.userId).toBe(ownerB.id);
    expect(after?.deletedAt).toBeNull();
  }

  // The other org and its owner survive — only the deleted user's own org is removed.
  expect(
    await db.query.organisations.findFirst({
      where: eq(organisations.id, orgB.id),
    }),
  ).toBeDefined();
  expect(
    await db.query.users.findFirst({
      where: eq(users.id, ownerB.id),
    }),
  ).toBeDefined();

  // The deleted user's own completed doc was orphaned to the service account.
  const ownedAfter = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, ownedCompleted.id),
    columns: { teamId: true, userId: true, deletedAt: true },
  });
  expect(ownedAfter, 'owned-org envelope should survive as an orphan').toBeDefined();
  expect(ownedAfter?.teamId).toBe(service.teamId);
  expect(ownedAfter?.userId).toBe(service.id);
  expect(ownedAfter?.deletedAt).not.toBeNull();

  // userA is gone.
  expect(
    await db.query.users.findFirst({
      where: eq(users.id, userA.id),
    }),
  ).toBeUndefined();
});

// ─── Owned org with members: org torn down, members survive, their docs orphaned ─

test('[USER][DELETE_ACCOUNT]: deleting the owner removes the org but keeps members and orphans their docs', async ({
  page,
}) => {
  const { user: owner, organisation, team } = await seedUser();

  const [member] = await seedOrganisationMembers({
    organisationId: organisation.id,
    members: [{ organisationRole: 'MEMBER' }],
  });

  // A member (not the owner) authored a completed doc inside the owned org's team.
  // The orphan logic filters by teamId only, so this must be orphaned too.
  const memberCompleted = await seedDocumentWithStatus(member, team.id, 'member-completed', DocumentStatus.COMPLETED);

  await deleteAccountViaUi(page, owner.email);

  await waitForOrganisationToBeGone(organisation.id);

  const service = await getDeletedServiceAccount();

  const after = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, memberCompleted.id),
    columns: { teamId: true, userId: true, deletedAt: true },
  });
  expect(after, 'member-authored envelope should survive as an orphan').toBeDefined();
  expect(after?.teamId).toBe(service.teamId);
  expect(after?.userId).toBe(service.id);
  expect(after?.deletedAt).not.toBeNull();

  // The member user survives — only the org and its owner are removed.
  expect(
    await db.query.users.findFirst({
      where: eq(users.id, member.id),
    }),
  ).toBeDefined();
  expect(
    await db.query.organisations.findFirst({
      where: eq(organisations.id, organisation.id),
    }),
  ).toBeUndefined();
  expect(
    await db.query.users.findFirst({
      where: eq(users.id, owner.id),
    }),
  ).toBeUndefined();
});

// ─── Owned org account (SSO) rows are cleaned up, members survive ────────────

test('[USER][DELETE_ACCOUNT]: org-linked account rows are removed when an owned org is torn down', async ({ page }) => {
  const { user: owner, organisation } = await seedUser();

  const [member] = await seedOrganisationMembers({
    organisationId: organisation.id,
    members: [{ organisationRole: 'MEMBER' }],
  });

  // Simulate a member who signed in through the organisation's SSO provider. Their account row is
  // keyed by the provider's `providerId`, with no foreign key to the organisation, so teardown must
  // delete it explicitly.
  const providerId = `org-${organisation.id}-${nanoid()}`;

  await db.execute(sql`
    INSERT INTO "ssoProvider" ("issuer", "userId", "providerId", "organizationId", "domain")
    VALUES ('https://idp.example.com', ${owner.id}, ${providerId}, ${organisation.id}, 'example.com')
  `);

  const now = new Date();

  const [orgAccount] = await db
    .insert(accounts)
    .values({
      accountId: `oidc-${nanoid()}`,
      providerId,
      userId: member.id,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  await deleteAccountViaUi(page, owner.email);

  await waitForOrganisationToBeGone(organisation.id);

  // The org-linked account row is gone...
  expect(
    await db.query.accounts.findFirst({
      where: eq(accounts.id, orgAccount.id),
    }),
  ).toBeUndefined();
  expect(await db.$count(accounts, eq(accounts.providerId, providerId))).toBe(0);

  // ...but the member user it belonged to survives (only the org + owner are removed).
  expect(
    await db.query.users.findFirst({
      where: eq(users.id, member.id),
    }),
  ).toBeDefined();
  expect(
    await db.query.users.findFirst({
      where: eq(users.id, owner.id),
    }),
  ).toBeUndefined();
});

// ─── Sad path: a mismatched confirmation email leaves everything intact ───────

test('[USER][DELETE_ACCOUNT]: a wrong confirmation email keeps the account, org and documents intact', async ({
  page,
}) => {
  const { user, organisation, team } = await seedUser();

  const completed = await seedDocumentWithStatus(user, team.id, 'kept-completed', DocumentStatus.COMPLETED);

  await apiSignin({ page, email: user.email, redirectPath: '/settings' });

  await page.getByRole('button', { name: 'Delete Account' }).click();
  await page.getByLabel('Confirm Email').fill('not-my-email@example.com');

  // The confirm button stays disabled while the email does not match.
  await expect(page.getByRole('button', { name: 'Confirm Deletion' })).toBeDisabled();

  // Nothing was deleted or orphaned.
  expect(
    await db.query.users.findFirst({
      where: eq(users.id, user.id),
    }),
  ).toBeDefined();
  expect(
    await db.query.organisations.findFirst({
      where: eq(organisations.id, organisation.id),
    }),
  ).toBeDefined();

  const docAfter = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, completed.id),
    columns: { teamId: true, userId: true, deletedAt: true },
  });
  expect(docAfter?.teamId).toBe(team.id);
  expect(docAfter?.userId).toBe(user.id);
  expect(docAfter?.deletedAt).toBeNull();
});
