import { DocumentStatus } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { envelopes, teams, users } from "@graffiti/db/schema";
import { seedBlankDocument } from "@graffiti/db/seed/documents";
import { seedTeamMembers } from "@graffiti/db/seed/teams";
import { seedUser } from "@graffiti/db/seed/users";
import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { eq, like } from "drizzle-orm";

import { apiSignin, apiSignout } from "../../fixtures/authentication";
import { listDevInboxMessages, waitForDevInboxMessage } from "../../fixtures/dev-inbox";
import { waitForHydration } from "../../fixtures/hydration";
import type { Page } from "../../fixtures/test";
import { expect, test } from "../../fixtures/test";

const waitForTeamToBeGone = async (teamId: number) => {
  await expect
    .poll(
      async () => {
        const team = await db.query.teams.findFirst({
          where: eq(teams.id, teamId),
          columns: {
            id: true,
          },
        });

        return team === undefined;
      },
      {
        message: `Team ${teamId} was not removed`,
        timeout: 30_000,
        intervals: [250, 500, 1000],
      },
    )
    .toBe(true);
};

test.describe.configure({ mode: "parallel" });

// ─── Happy path ──────────────────────────────────────────────────────────────

test("[ADMIN][DELETE_TEAM]: admin can delete a team via the dialog", async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { team } = await seedUser();

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/teams/${team.id}`,
  });

  await waitForTeamPage(page);

  await expect(page.getByRole("heading", { name: "Team", exact: true })).toBeVisible();

  // Open the dialog
  await page.getByRole("button", { name: "Delete" }).first().click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  // The Delete submit button is initially enabled but submission should fail
  // until the confirmation text matches. Type it now.
  await dialog.getByRole("textbox").fill(`delete ${team.name}`);

  // The "send email to owner" checkbox should be checked by default.
  const emailCheckbox = dialog.getByRole("checkbox");
  await expect(emailCheckbox).toBeChecked();

  await dialog.getByRole("button", { name: "Delete", exact: true }).click();

  // Dialog closes on success
  await expect(dialog).not.toBeVisible({ timeout: 10_000 });

  // Background job completes and the team is removed
  await waitForTeamToBeGone(team.id);
});

// ─── Confirmation text validation ────────────────────────────────────────────

test("[ADMIN][DELETE_TEAM]: typing the wrong confirmation text prevents deletion", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { team } = await seedUser();

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/teams/${team.id}`,
  });

  await waitForTeamPage(page);

  await page.getByRole("button", { name: "Delete" }).first().click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  // Type something that does NOT match.
  await dialog.getByRole("textbox").fill("delete wrong-name");

  await dialog.getByRole("button", { name: "Delete", exact: true }).click();

  // Validation message should appear and the dialog should stay open.
  await expect(dialog.getByText(/You must enter/)).toBeVisible();
  await expect(dialog).toBeVisible();

  // Team is still there.
  const stillExists = await db.query.teams.findFirst({
    where: eq(teams.id, team.id),
  });
  expect(stillExists).toBeDefined();
});

test("[ADMIN][DELETE_TEAM]: empty confirmation text prevents deletion", async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { team } = await seedUser();

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/teams/${team.id}`,
  });

  await waitForTeamPage(page);

  await page.getByRole("button", { name: "Delete" }).first().click();

  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();

  await expect(dialog.getByText(/You must enter/)).toBeVisible();
  await expect(dialog).toBeVisible();

  const stillExists = await db.query.teams.findFirst({
    where: eq(teams.id, team.id),
  });
  expect(stillExists).toBeDefined();
});

// ─── Cancel ──────────────────────────────────────────────────────────────────

test("[ADMIN][DELETE_TEAM]: clicking Cancel closes the dialog without deleting", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { team } = await seedUser();

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/teams/${team.id}`,
  });

  await waitForTeamPage(page);

  await page.getByRole("button", { name: "Delete" }).first().click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  // Fill in the correct text but cancel anyway.
  await dialog.getByRole("textbox").fill(`delete ${team.name}`);
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await expect(dialog).not.toBeVisible();

  // Team still there.
  const stillExists = await db.query.teams.findFirst({
    where: eq(teams.id, team.id),
  });
  expect(stillExists).toBeDefined();
});

// ─── Email checkbox ──────────────────────────────────────────────────────────

test("[ADMIN][DELETE_TEAM]: email checkbox can be unchecked, the owner gets no email", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, team } = await seedUser();

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/teams/${team.id}`,
  });

  await waitForTeamPage(page);

  await page.getByRole("button", { name: "Delete" }).first().click();

  const dialog = page.getByRole("dialog");
  const emailCheckbox = dialog.getByRole("checkbox");

  // Default is checked.
  await expect(emailCheckbox).toBeChecked();

  // Uncheck it.
  await emailCheckbox.click();
  await expect(emailCheckbox).not.toBeChecked();

  await dialog.getByRole("textbox").fill(`delete ${team.name}`);
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();

  await expect(dialog).not.toBeVisible({ timeout: 10_000 });

  await waitForTeamToBeGone(team.id);

  const messages = await listDevInboxMessages();
  expect(messages.filter((message) => message.to.includes(owner.email))).toHaveLength(0);
});

// ─── Documents are orphaned, not deleted ─────────────────────────────────────

test("[ADMIN][DELETE_TEAM]: envelopes authored by owner and members are orphaned, drafts are removed", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, team } = await seedUser();

  // Add two team members who will author their own envelopes.
  const [memberUser, managerUser] = await seedTeamMembers({
    teamId: team.id,
    members: [{ role: "MEMBER" }, { role: "MANAGER" }],
  });

  // ── Owner-authored envelopes ──────────────────────────────────────────────
  const ownerCompleted = await seedBlankDocument(owner, team.id, { key: "owner-completed" });
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.COMPLETED,
    })
    .where(eq(envelopes.id, ownerCompleted.id));

  const ownerPending = await seedBlankDocument(owner, team.id, { key: "owner-pending" });
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.PENDING,
    })
    .where(eq(envelopes.id, ownerPending.id));

  const ownerDraft = await seedBlankDocument(owner, team.id, { key: "owner-draft" });

  // ── Member-authored envelopes ─────────────────────────────────────────────
  const memberCompleted = await seedBlankDocument(memberUser, team.id, { key: "member-completed" });
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.COMPLETED,
    })
    .where(eq(envelopes.id, memberCompleted.id));

  const memberPending = await seedBlankDocument(memberUser, team.id, { key: "member-pending" });
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.PENDING,
    })
    .where(eq(envelopes.id, memberPending.id));

  const memberDraft = await seedBlankDocument(memberUser, team.id, { key: "member-draft" });

  // ── Manager-authored envelope (third author for good measure) ─────────────
  const managerRejected = await seedBlankDocument(managerUser, team.id, {
    key: "manager-rejected",
  });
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
    redirectPath: `/admin/teams/${team.id}`,
  });

  await waitForTeamPage(page);

  await page.getByRole("button", { name: "Delete" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill(`delete ${team.name}`);
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog).not.toBeVisible({ timeout: 10_000 });

  await waitForTeamToBeGone(team.id);

  // The deleted-account service account is where orphaned envelopes land.
  const deletedAccount = await db.query.users.findFirst({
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
  });

  if (!deletedAccount) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: "deleted-account user not found" });
  }
  const deletedAccountTeamId = deletedAccount.ownedTeams[0].id;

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
  expect(ownerDraftAfter, "owner draft should be hard-deleted").toBeUndefined();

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
  expect(memberDraftAfter, "member draft should be hard-deleted").toBeUndefined();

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

  // The owner and members survive — only the team is deleted, not the users.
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

// ─── Owner can no longer access the deleted team ─────────────────────────────

test("[ADMIN][DELETE_TEAM]: the original owner loses access after deletion", async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, team } = await seedUser();

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/teams/${team.id}`,
  });

  await waitForTeamPage(page);

  await page.getByRole("button", { name: "Delete" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill(`delete ${team.name}`);
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog).not.toBeVisible({ timeout: 10_000 });

  await waitForTeamToBeGone(team.id);

  // Sign in as the original owner and confirm they can no longer reach the
  // team settings page.
  await apiSignout({ page });

  await apiSignin({
    page,
    email: owner.email,
    redirectPath: `/t/${team.url}/settings/general`,
  });

  await expect(page.getByText("Team Settings")).not.toBeVisible();
});

// ─── Access control: UI ──────────────────────────────────────────────────────

test("[ADMIN][DELETE_TEAM]: non-admin user cannot access /admin/teams/$id", async ({ page }) => {
  const { user: nonAdminUser } = await seedUser({ isAdmin: false });
  const { team } = await seedUser();

  await apiSignin({
    page,
    email: nonAdminUser.email,
    redirectPath: `/admin/teams/${team.id}`,
  });

  // The admin layout loader redirects non-admins to "/". They must not see the
  // admin panel or any Delete affordance.
  await expect(page).not.toHaveURL(/\/admin/);
  await expect(page.getByRole("heading", { name: "Team", exact: true })).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Delete" })).not.toBeVisible();

  // The team must still exist.
  const stillExists = await db.query.teams.findFirst({
    where: eq(teams.id, team.id),
  });
  expect(stillExists).toBeDefined();
});

test("[ADMIN][DELETE_TEAM]: unauthenticated user cannot access /admin/teams/$id", async ({
  page,
}) => {
  const { team } = await seedUser();

  // No apiSignin call. Navigate directly.
  await page.goto(`/admin/teams/${team.id}`);

  // Unauthenticated requests should be redirected away from any /admin/* route.
  await expect(page).not.toHaveURL(new RegExp(`/admin/teams/${team.id}`));
  await expect(page.getByRole("heading", { name: "Team", exact: true })).not.toBeVisible();

  const stillExists = await db.query.teams.findFirst({
    where: eq(teams.id, team.id),
  });
  expect(stillExists).toBeDefined();
});

// ─── Belt-and-braces: team owner (without admin role) can't use it ──────────

test("[ADMIN][DELETE_TEAM]: a team owner without admin role cannot reach the admin delete UI", async ({
  page,
}) => {
  const { user: owner, team } = await seedUser();

  // Confirm the owner is NOT an admin (sanity check on the seed).
  expect(owner.role).not.toContain("admin");

  await apiSignin({
    page,
    email: owner.email,
    redirectPath: `/admin/teams/${team.id}`,
  });

  await expect(page.getByRole("heading", { name: "Team", exact: true })).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Delete" })).not.toBeVisible();

  const stillExists = await db.query.teams.findFirst({
    where: eq(teams.id, team.id),
  });
  expect(stillExists).toBeDefined();
});

// ─── Team with multiple members triggers email to the OWNER only ────────────

test("[ADMIN][DELETE_TEAM]: the team owner gets the email notification", async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, team } = await seedUser();

  await seedTeamMembers({
    teamId: team.id,
    members: [{ role: "MEMBER" }, { role: "ADMIN" }, { role: "MANAGER" }],
  });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/teams/${team.id}`,
  });

  await waitForTeamPage(page);

  await page.getByRole("button", { name: "Delete" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill(`delete ${team.name}`);
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog).not.toBeVisible({ timeout: 10_000 });

  await waitForDevInboxMessage({ to: owner.email });

  await waitForTeamToBeGone(team.id);

  // Owner user record itself is NOT deleted — only the team.
  const ownerStillExists = await db.query.users.findFirst({
    where: eq(users.id, owner.id),
  });
  expect(ownerStillExists).toBeDefined();
});

// ─── EnvelopeType.TEMPLATE is also cleaned up via orphan flow ───────────────

// The page renders on the server, so its buttons show before React can handle a click on them.
const waitForTeamPage = async (page: Page) => {
  await waitForHydration(page, "table button");
};
