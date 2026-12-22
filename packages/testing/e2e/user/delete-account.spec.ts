import { DocumentStatus, EnvelopeType, TeamMemberRole } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { seedBlankDocument } from "@graffiti/db/seed/documents";
import { seedTeamMembers } from "@graffiti/db/seed/teams";
import { seedUser } from "@graffiti/db/seed/users";
import type { User } from "@graffiti/db/types";
import { nanoid } from "@graffiti/lib/universal/id";
import { teamSsoProviderId } from "@graffiti/lib/utils/team-authentication-portal";
import { getAppUrl } from "../fixtures/app-url";
import type { Page } from "../fixtures/test";
import { expect, test } from "../fixtures/test";

import { accounts, envelopes, teams, users } from "@graffiti/db/schema";
import { assertFound } from "@graffiti/db/seed/utils";
import { eq, like, sql } from "drizzle-orm";
import { apiSignin } from "../fixtures/authentication";

test.describe.configure({ mode: "parallel" });

const WEBAPP_BASE_URL = getAppUrl();

/**
 * The deleted-account service account is where orphaned DOCUMENT envelopes land
 * when the team they belong to is torn down. It is created by a migration so
 * it always exists in the test database.
 */
const getDeletedServiceAccount = async () => {
  const deletedAccount = assertFound(
    await db.query.users.findFirst({
      where: like(users.email, "deleted-account@%"),
      columns: {
        id: true,
      },
      with: {
        ownedTeams: {
          columns: {
            id: true,
          },
        },
      },
    }),
    "deleted account",
  );

  return {
    id: deletedAccount.id,
    teamId: deletedAccount.ownedTeams[0].id,
  };
};

/**
 * Drives the account deletion through the settings UI, exactly as a user would.
 * Returns once the app has redirected to the sign-in page (deletion is performed
 * synchronously by the `profile.deleteAccount` mutation before the redirect).
 */
const deleteAccountViaUi = async (page: Page, email: string) => {
  await apiSignin({ page, email, redirectPath: "/settings" });

  await page.getByRole("button", { name: "Delete Account" }).click();
  await page.getByLabel("Confirm Email").fill(email);

  await expect(page.getByRole("button", { name: "Confirm Deletion" })).not.toBeDisabled();
  await page.getByRole("button", { name: "Confirm Deletion" }).click();

  await page.waitForURL(`${WEBAPP_BASE_URL}/signin`);
};

const seedDocumentWithStatus = async (
  sender: User,
  teamId: number,
  key: string,
  status: DocumentStatus,
) => {
  const document = await seedBlankDocument(sender, teamId, { key });

  if (status !== DocumentStatus.DRAFT) {
    await db.update(envelopes).set({ status }).where(eq(envelopes.id, document.id));
  }

  return document;
};

const waitForTeamToBeGone = async (teamId: number) => {
  await expect
    .poll(
      async () => {
        const team = await db.query.teams.findFirst({
          where: eq(teams.id, teamId),
          columns: { id: true },
        });

        return team === undefined;
      },
      {
        message: `Team ${teamId} was not removed after account deletion`,
        timeout: 15_000,
        intervals: [250, 500, 1000],
      },
    )
    .toBe(true);
};

// ─── Happy path: the basic flow still works ──────────────────────────────────

test("[USER] delete account", async ({ page }) => {
  const { user } = await seedUser();

  await deleteAccountViaUi(page, user.email);

  // Verify that the user no longer exists in the database.
  const deletedUser = await db.query.users.findFirst({
    where: eq(users.email, user.email),
  });

  expect(deletedUser).toBeUndefined();
});

// ─── Owned team: documents orphaned to the service account ───────────────────

test("[USER][DELETE_ACCOUNT]: owned team docs are orphaned to service account, drafts and templates removed", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  // Inflight/completed DOCUMENT envelopes that must survive as orphans.
  const completed = await seedDocumentWithStatus(
    user,
    team.id,
    "owned-completed",
    DocumentStatus.COMPLETED,
  );
  const pending = await seedDocumentWithStatus(
    user,
    team.id,
    "owned-pending",
    DocumentStatus.PENDING,
  );
  const rejected = await seedDocumentWithStatus(
    user,
    team.id,
    "owned-rejected",
    DocumentStatus.REJECTED,
  );

  // A draft DOCUMENT — orphan only re-parents PENDING/REJECTED/COMPLETED, so it is hard-deleted.
  const draft = await seedDocumentWithStatus(user, team.id, "owned-draft", DocumentStatus.DRAFT);

  // A TEMPLATE — orphan only re-parents DOCUMENT envelopes, so it is hard-deleted.
  const template = await seedBlankDocument(user, team.id, { key: "owned-template" });
  await db
    .update(envelopes)
    .set({ type: EnvelopeType.TEMPLATE })
    .where(eq(envelopes.id, template.id));

  expect(await db.$count(envelopes, eq(envelopes.teamId, team.id))).toBe(5);

  await deleteAccountViaUi(page, user.email);

  await waitForTeamToBeGone(team.id);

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

  // The owned team and the user are gone. Nothing references the old team.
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

// ─── Member of another team: documents transferred to the OWNER, not deleted ─

test("[USER][DELETE_ACCOUNT]: docs in teams the user is a member of are transferred to the team owner", async ({
  page,
}) => {
  // Another team, owned by someone else, that the deleted user is merely a member of.
  const { user: ownerB, team: teamB } = await seedUser();

  // The account being deleted. They own a team too.
  const { user: userA, team: teamA } = await seedUser();

  await seedTeamMembers({
    teamId: teamB.id,
    members: [{ email: userA.email, role: TeamMemberRole.MEMBER }],
  });

  // userA authors envelopes inside teamB (both completed and draft).
  const memberCompleted = await seedDocumentWithStatus(
    userA,
    teamB.id,
    "member-completed",
    DocumentStatus.COMPLETED,
  );
  const memberDraft = await seedDocumentWithStatus(
    userA,
    teamB.id,
    "member-draft",
    DocumentStatus.DRAFT,
  );

  // userA also has a completed doc in their OWN team (should orphan to service account).
  const ownedCompleted = await seedDocumentWithStatus(
    userA,
    teamA.id,
    "owned-completed",
    DocumentStatus.COMPLETED,
  );

  await deleteAccountViaUi(page, userA.email);

  await waitForTeamToBeGone(teamA.id);

  const service = await getDeletedServiceAccount();

  // Member-team envelopes — regardless of status — are reassigned to teamB's owner,
  // stay in teamB, and are NOT soft-deleted.
  for (const original of [memberCompleted, memberDraft]) {
    const after = await db.query.envelopes.findFirst({
      where: eq(envelopes.id, original.id),
      columns: { id: true, teamId: true, userId: true, deletedAt: true },
    });

    expect(
      after,
      `member envelope ${original.id} should be transferred, not deleted`,
    ).toBeDefined();
    expect(after?.teamId).toBe(teamB.id);
    expect(after?.userId).toBe(ownerB.id);
    expect(after?.deletedAt).toBeNull();
  }

  // The other team and its owner survive — only the deleted user's own team is removed.
  expect(
    await db.query.teams.findFirst({
      where: eq(teams.id, teamB.id),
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
  expect(ownedAfter, "owned-team envelope should survive as an orphan").toBeDefined();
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

// ─── Owned team with members: team torn down, members survive, their docs orphaned

test("[USER][DELETE_ACCOUNT]: deleting the owner removes the team but keeps members and orphans their docs", async ({
  page,
}) => {
  const { user: owner, team } = await seedUser();

  const [member] = await seedTeamMembers({
    teamId: team.id,
    members: [{ role: TeamMemberRole.MEMBER }],
  });

  // A member (not the owner) authored a completed doc inside the owned team.
  // The orphan logic filters by teamId only, so this must be orphaned too.
  const memberCompleted = await seedDocumentWithStatus(
    member,
    team.id,
    "member-completed",
    DocumentStatus.COMPLETED,
  );

  await deleteAccountViaUi(page, owner.email);

  await waitForTeamToBeGone(team.id);

  const service = await getDeletedServiceAccount();

  const after = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, memberCompleted.id),
    columns: { teamId: true, userId: true, deletedAt: true },
  });
  expect(after, "member-authored envelope should survive as an orphan").toBeDefined();
  expect(after?.teamId).toBe(service.teamId);
  expect(after?.userId).toBe(service.id);
  expect(after?.deletedAt).not.toBeNull();

  // The member user survives — only the team and its owner are removed.
  expect(
    await db.query.users.findFirst({
      where: eq(users.id, member.id),
    }),
  ).toBeDefined();
  expect(
    await db.query.teams.findFirst({
      where: eq(teams.id, team.id),
    }),
  ).toBeUndefined();
  expect(
    await db.query.users.findFirst({
      where: eq(users.id, owner.id),
    }),
  ).toBeUndefined();
});

// ─── Owned team account (SSO) rows are cleaned up, members survive ───────────

test("[USER][DELETE_ACCOUNT]: team-linked account rows are removed when an owned team is torn down", async ({
  page,
}) => {
  const { user: owner, team } = await seedUser();

  const [member] = await seedTeamMembers({
    teamId: team.id,
    members: [{ role: TeamMemberRole.MEMBER }],
  });

  // Simulate a member who signed in through the team's SSO provider. Their account row is keyed by
  // the provider's `providerId`, with no foreign key to the team, so teardown must delete it
  // explicitly. The provider id is the one team SSO gives the team's provider.
  const providerId = teamSsoProviderId(team.id);

  await db.execute(sql`
    INSERT INTO "ssoProvider" ("issuer", "userId", "providerId", "domain")
    VALUES ('https://idp.example.com', ${owner.id}, ${providerId}, 'example.com')
  `);

  const now = new Date();

  const [ssoAccount] = await db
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

  await waitForTeamToBeGone(team.id);

  // The team-linked account row is gone...
  expect(
    await db.query.accounts.findFirst({
      where: eq(accounts.id, ssoAccount.id),
    }),
  ).toBeUndefined();
  expect(await db.$count(accounts, eq(accounts.providerId, providerId))).toBe(0);

  // ...but the member user it belonged to survives (only the team + owner are removed).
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

test("[USER][DELETE_ACCOUNT]: a wrong confirmation email keeps the account, team and documents intact", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const completed = await seedDocumentWithStatus(
    user,
    team.id,
    "kept-completed",
    DocumentStatus.COMPLETED,
  );

  await apiSignin({ page, email: user.email, redirectPath: "/settings" });

  await page.getByRole("button", { name: "Delete Account" }).click();
  await page.getByLabel("Confirm Email").fill("not-my-email@example.com");

  // The confirm button stays disabled while the email does not match.
  await expect(page.getByRole("button", { name: "Confirm Deletion" })).toBeDisabled();

  // Nothing was deleted or orphaned.
  expect(
    await db.query.users.findFirst({
      where: eq(users.id, user.id),
    }),
  ).toBeDefined();
  expect(
    await db.query.teams.findFirst({
      where: eq(teams.id, team.id),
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
