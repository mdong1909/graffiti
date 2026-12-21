import { OrganisationGroupType, OrganisationMemberRole, TeamMemberRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { seedTeamMember } from '@graffiti/db/seed/teams';
import { seedUser } from '@graffiti/db/seed/users';
import { generateDatabaseId } from '@graffiti/lib/universal/id';
import { expect, test } from '../../fixtures/test';
import type { Page } from '../../fixtures/test';

import { organisationGroupMembers, organisationGroups, organisationMembers, teamGroups } from '@graffiti/db/schema';
import { assertFound } from '@graffiti/db/seed/utils';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { and, eq } from 'drizzle-orm';
import { apiSignin } from '../../fixtures/authentication';
import { callFate } from '../../fixtures/fate';

test.describe.configure({ mode: 'parallel' });

/**
 * Calls a team-group fate mutation directly, bypassing the UI.
 *
 * The UI only ever surfaces CUSTOM / INTERNAL_ORGANISATION groups, so these
 * authorisation rules must be enforced on the server - a crafted request can
 * target any `teamGroupId`, including the system-managed INTERNAL_TEAM groups.
 */
const callTeamGroupMutation = async (
  page: Page,
  mutation: 'teamGroup.delete' | 'teamGroup.update',
  input: Record<string, unknown>,
) =>
  await callFate(page, {
    kind: 'mutation',
    name: mutation,
    input,
    select: ['id'],
  });

/**
 * Every team is created with three system-managed INTERNAL_TEAM groups
 * (admin/manager/member). They are the backbone of team-specific access and,
 * like organisation internal groups, must not be deletable - deleting them
 * silently strips team members of access while leaving the team row in place.
 */
test('[TEAMS]: internal team groups cannot be deleted via the API', async ({ page }) => {
  // Member inheritance OFF: membership is granted exclusively through the team's
  // INTERNAL_TEAM groups, so removing them is what causes the access loss.
  const { user: owner, team } = await seedUser({ inheritMembers: false });

  // A direct team member whose access depends on the INTERNAL_TEAM member group.
  const directMember = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });

  await apiSignin({ page, email: owner.email, redirectPath: null });

  const internalTeamGroups = await db
    .select({ id: teamGroups.id, teamRole: teamGroups.teamRole })
    .from(teamGroups)
    .innerJoin(organisationGroups, eq(teamGroups.organisationGroupId, organisationGroups.id))
    .where(and(eq(teamGroups.teamId, team.id), eq(organisationGroups.type, OrganisationGroupType.INTERNAL_TEAM)));

  // admin + manager + member.
  expect(internalTeamGroups).toHaveLength(3);

  for (const group of internalTeamGroups) {
    const response = await callTeamGroupMutation(page, 'teamGroup.delete', {
      teamId: team.id,
      teamGroupId: group.id,
    });

    expect(response.ok, `INTERNAL_TEAM ${group.teamRole} group must not be deletable`).toBe(false);
  }

  // None of the internal groups were removed.
  const remaining = await db
    .select({ id: teamGroups.id })
    .from(teamGroups)
    .innerJoin(organisationGroups, eq(teamGroups.organisationGroupId, organisationGroups.id))
    .where(and(eq(teamGroups.teamId, team.id), eq(organisationGroups.type, OrganisationGroupType.INTERNAL_TEAM)));

  expect(remaining).toHaveLength(3);

  // The direct member therefore keeps their team access.
  const [memberStillHasAccess] = await db
    .select({ id: teamGroups.id })
    .from(teamGroups)
    .innerJoin(organisationGroups, eq(teamGroups.organisationGroupId, organisationGroups.id))
    .innerJoin(organisationGroupMembers, eq(organisationGroupMembers.groupId, organisationGroups.id))
    .innerJoin(organisationMembers, eq(organisationGroupMembers.organisationMemberId, organisationMembers.id))
    .where(
      and(
        eq(teamGroups.teamId, team.id),
        eq(organisationGroups.type, OrganisationGroupType.INTERNAL_TEAM),
        eq(organisationMembers.userId, directMember.id),
      ),
    )
    .limit(1);

  expect(memberStillHasAccess).toBeDefined();
});

/**
 * Guards against over-blocking: user-created (CUSTOM) team groups are not
 * internal and must remain removable by team managers/admins.
 */
test('[TEAMS]: custom team groups can still be deleted', async ({ page }) => {
  const { user: owner, organisation, team } = await seedUser({ inheritMembers: false });

  const organisationGroupId = generateDatabaseId('org_group');

  await db.insert(organisationGroups).values({
    id: organisationGroupId,
    name: `custom-${team.url}`,
    type: OrganisationGroupType.CUSTOM,
    organisationRole: OrganisationMemberRole.MEMBER,
    organisationId: organisation.id,
  });

  const [customTeamGroup] = await db
    .insert(teamGroups)
    .values({
      id: generateDatabaseId('team_group'),
      organisationGroupId,
      teamId: team.id,
      teamRole: TeamMemberRole.MEMBER,
    })
    .returning();

  await apiSignin({ page, email: owner.email, redirectPath: null });

  const response = await callTeamGroupMutation(page, 'teamGroup.delete', {
    teamId: team.id,
    teamGroupId: customTeamGroup.id,
  });

  expect(response.ok).toBe(true);

  const deleted = await db.query.teamGroups.findFirst({
    where: eq(teamGroups.id, customTeamGroup.id),
  });

  expect(deleted).toBeUndefined();
});

/**
 * The same root cause affects updates: an INTERNAL_TEAM group's role must not be
 * editable either, otherwise a team admin could rewrite the backbone roles
 * (e.g. promote the member group to admin).
 */
test('[TEAMS]: internal team groups cannot be updated via the API', async ({ page }) => {
  const { user: owner, team } = await seedUser({ inheritMembers: false });

  await apiSignin({ page, email: owner.email, redirectPath: null });

  const [internalMemberGroup] = await db
    .select({ id: teamGroups.id })
    .from(teamGroups)
    .innerJoin(organisationGroups, eq(teamGroups.organisationGroupId, organisationGroups.id))
    .where(
      and(
        eq(teamGroups.teamId, team.id),
        eq(teamGroups.teamRole, TeamMemberRole.MEMBER),
        eq(organisationGroups.type, OrganisationGroupType.INTERNAL_TEAM),
      ),
    )
    .limit(1);

  if (!internalMemberGroup) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Internal member group not found' });
  }

  const response = await callTeamGroupMutation(page, 'teamGroup.update', {
    id: internalMemberGroup.id,
    data: { teamRole: TeamMemberRole.ADMIN },
  });

  expect(response.ok).toBe(false);

  const reloaded = assertFound(
    await db.query.teamGroups.findFirst({
      where: eq(teamGroups.id, internalMemberGroup.id),
    }),
    'teamGroup',
  );

  expect(reloaded.teamRole).toBe(TeamMemberRole.MEMBER);
});
