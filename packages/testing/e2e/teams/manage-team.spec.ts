import { TeamMemberRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { seedBlankDocument, seedPendingDocument } from '@graffiti/db/seed/documents';
import { seedTeamForOwner, seedTeamMember } from '@graffiti/db/seed/teams';
import { seedUser } from '@graffiti/db/seed/users';
import { getAppUrl } from '../fixtures/app-url';
import { callFate } from '../fixtures/fate';
import { appErrorCodeOf } from '../fixtures/teams';
import { expect, test } from '../fixtures/test';
import type { Page } from '../fixtures/test';

import { envelopes, teams } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { eq } from 'drizzle-orm';
import { apiSignin } from '../fixtures/authentication';
import { expectTextToBeVisible } from '../fixtures/generic';

test('[TEAMS]: create team', async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/settings/teams`,
  });

  // The owner of a team can delete it but never leave it.
  await expect(page.getByRole('button', { name: 'Leave' })).toBeDisabled();

  const teamId = `team-${Date.now()}`;

  // Create team.
  await page.getByRole('button', { name: 'Create team' }).click();
  await page.getByLabel('Team Name*').fill(teamId);
  await page.getByTestId('dialog-create-team-button').click();

  await page.getByTestId('dialog-create-team-button').waitFor({ state: 'hidden' });

  // Goto new team settings page.
  await page
    .getByTestId('user-teams-list')
    .getByRole('listitem')
    .filter({ hasText: teamId })
    .getByRole('link', { name: 'Manage', exact: true })
    .click();
});

test('[TEAMS]: delete team', async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings`,
  });

  // Delete team.
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByLabel(`Confirm by typing delete ${team.name}`).fill(`delete ${team.name}`);
  await page.getByRole('button', { name: 'Delete' }).click();

  // Your team has been successfully deleted
  await expectTextToBeVisible(page, 'Your team has been successfully deleted');
});

test('[TEAMS]: delete team without transferring documents', async ({ page }) => {
  const { user, team } = await seedUser();
  const otherTeam = await seedTeamForOwner({ ownerUserId: user.id });
  const document = await seedBlankDocument(user, team.id);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings`,
  });

  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByLabel(`Confirm by typing delete ${team.name}`).fill(`delete ${team.name}`);

  const transferSelect = page.getByRole('dialog').getByRole('combobox');

  // Pick a team first: "Don't transfer" has to replace that choice, not only work as the untouched default.
  await transferSelect.click();
  await page.getByRole('option', { name: otherTeam.name }).click();
  await transferSelect.click();
  await page.getByRole('option', { name: "Don't transfer (Delete all documents)" }).click();
  await expect(transferSelect).toHaveText("Don't transfer (Delete all documents)");

  await page.getByRole('button', { name: 'Delete' }).click();

  await expectTextToBeVisible(page, 'Your team has been successfully deleted');

  expect(
    await db.query.teams.findFirst({
      where: eq(teams.id, team.id),
    }),
  ).toBeUndefined();
  expect(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
    }),
  ).toBeUndefined();
});

test('[TEAMS]: delete team and transfer documents to another team', async ({ page }) => {
  const { user, team } = await seedUser();
  const otherTeam = await seedTeamForOwner({ ownerUserId: user.id });
  const document = await seedBlankDocument(user, team.id);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings`,
  });

  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByLabel(`Confirm by typing delete ${team.name}`).fill(`delete ${team.name}`);

  await page.getByRole('dialog').getByRole('combobox').click();
  await page.getByRole('option', { name: otherTeam.name }).click();

  await page.getByRole('button', { name: 'Delete' }).click();

  await expectTextToBeVisible(page, 'Your team has been successfully deleted');

  expect(
    await db.query.teams.findFirst({
      where: eq(teams.id, team.id),
    }),
  ).toBeUndefined();

  const transferredDocument = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, document.id),
  });

  expect(transferredDocument?.teamId).toBe(otherTeam.id);
});

test('[TEAMS]: delete team cannot transfer documents to a team the owner does not own', async ({ page }) => {
  const { user: owner, team } = await seedUser();
  const document = await seedBlankDocument(owner, team.id);

  // seedTeamMember goes through seedUser, so the attacker also owns a team of their own.
  const attacker = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.ADMIN });
  const attackerTeam = await db.query.teams.findFirst({
    where: eq(teams.ownerUserId, attacker.id),
  });

  if (!attackerTeam) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Attacker team not found' });
  }

  await apiSignin({ page, email: attacker.email });

  const result = await requestTeamDelete(page, { teamId: team.id, transferTeamId: attackerTeam.id });

  expect(appErrorCodeOf(result)).toBe(AppErrorCode.INVALID_REQUEST);

  const untouchedTeam = await db.query.teams.findFirst({
    where: eq(teams.id, team.id),
  });

  expect(untouchedTeam).toBeDefined();

  const untouchedDocument = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, document.id),
  });

  expect(untouchedDocument?.teamId).toBe(team.id);
});

test('[TEAMS]: delete team cannot transfer documents to itself', async ({ page }) => {
  const { user, team } = await seedUser();
  const document = await seedPendingDocument(user, team.id, ['signer@test.graffiti.test']);

  await apiSignin({ page, email: user.email });

  const result = await requestTeamDelete(page, { teamId: team.id, transferTeamId: team.id });

  expect(appErrorCodeOf(result)).toBe(AppErrorCode.INVALID_REQUEST);

  const untouchedDocument = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, document.id),
  });

  expect(untouchedDocument?.teamId).toBe(team.id);
});

test('[TEAMS]: update team', async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings`,
  });

  const updatedTeamId = `team-${Date.now()}`;

  // Update team.
  await page.getByLabel('Team Name*').click();
  await page.getByLabel('Team Name*').clear();
  await page.getByLabel('Team Name*').fill(updatedTeamId);
  await page.getByLabel('Team URL*').click();
  await page.getByLabel('Team URL*').clear();
  await page.getByLabel('Team URL*').fill(updatedTeamId);

  await page.getByRole('button', { name: 'Save changes' }).click();

  // Check we have been redirected to the new team URL and the name is updated.
  // The team settings index redirects to the explicit General route.
  await page.waitForURL(`${getAppUrl()}/t/${updatedTeamId}/settings/general`);
});

// The delete dialog never offers these transfer targets, so the request has to be crafted.
const requestTeamDelete = async (page: Page, input: { teamId: number; transferTeamId?: number }) =>
  await callFate(page, {
    kind: 'mutation',
    name: 'team.delete',
    input,
    select: ['id'],
  });

test('[TEAMS]: refusing to delete the only personal team keeps its documents', async ({ page }) => {
  const { user, team } = await seedUser({ isPersonalTeam: true });
  const draft = await seedBlankDocument(user, team.id);
  const pending = await seedPendingDocument(user, team.id, ['signer@test.graffiti.test']);

  await apiSignin({ page, email: user.email });

  const result = await requestTeamDelete(page, { teamId: team.id });

  expect(appErrorCodeOf(result)).toBe(AppErrorCode.INVALID_REQUEST);

  const keptDocuments = await db.query.envelopes.findMany({
    where: eq(envelopes.teamId, team.id),
    columns: {
      id: true,
    },
  });

  expect(keptDocuments.map(({ id }) => id).sort()).toEqual([draft.id, pending.id].sort());
});
