import { createTeamMembers } from '@graffiti/trpc/server/team-router/create-team-members';
import { and, eq } from 'drizzle-orm';
import { customAlphabet } from 'nanoid';

import { db } from '../src/client';
import { OrganisationMemberRole, TeamMemberRole } from '../src/enums';
import { organisationMembers, organisations, teamEmails, teamEmailVerifications, teams } from '../src/schema';
import { seedOrganisationMembers } from './organisations';
import { seedUser } from './users';
import { assertFound } from './utils';

const EMAIL_DOMAIN = `test.graffiti.test`;
const nanoid = customAlphabet('1234567890abcdef', 10);

type SeedTeamOptions = {
  createTeamMembers?: number;
  createTeamEmail?: true | string;
  createTeamOptions?: Partial<typeof teams.$inferInsert>;
};

export const seedTeam = async ({ createTeamMembers = 0, createTeamEmail }: SeedTeamOptions = {}) => {
  const {
    user: owner,
    team: seededTeam,
    organisation: seededOrganisation,
  } = await seedUser({
    name: 'Owner',
    teamEmail: createTeamEmail === true ? `${nanoid()}@${EMAIL_DOMAIN}` : createTeamEmail,
  });

  const teamUrl = seededTeam.url;

  await seedOrganisationMembers({
    members: Array.from({ length: createTeamMembers }).map((_, i) => ({
      name: `${teamUrl}-member-${i + 1}`,
      email: `${teamUrl}-member-${i + 1}@${EMAIL_DOMAIN}`,
      organisationRole: OrganisationMemberRole.MEMBER,
    })),
    organisationId: seededOrganisation.id,
  });

  const team = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, seededTeam.id),
      with: {
        teamEmail: true,
        teamGlobalSettings: true,
      },
    }),
    'team',
  );

  const organisation = assertFound(
    await db.query.organisations.findFirst({
      where: eq(organisations.id, seededOrganisation.id),
      with: {
        members: {
          with: {
            user: true,
          },
        },
      },
    }),
    'organisation',
  );

  return {
    owner,
    team,
    organisation,
  };
};

export const unseedTeam = async (teamUrl: string) => {
  await db.delete(teams).where(eq(teams.url, teamUrl));
};

type SeedTeamMemberOptions = {
  teamId: number;
  role?: TeamMemberRole;
  name?: string;
};

export const seedTeamMember = async ({ teamId, name, role = TeamMemberRole.ADMIN }: SeedTeamMemberOptions) => {
  const { user } = await seedUser({ name });

  const team = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, teamId),
      with: {
        organisation: true,
      },
    }),
    'team',
  );

  await seedOrganisationMembers({
    members: [
      {
        name: user.name ?? '',
        email: user.email,
        organisationRole: OrganisationMemberRole.MEMBER,
      },
    ],
    organisationId: team.organisationId,
  });

  const organisationMember = assertFound(
    await db.query.organisationMembers.findFirst({
      where: and(eq(organisationMembers.userId, user.id), eq(organisationMembers.organisationId, team.organisationId)),
    }),
    'organisation member',
  );

  await createTeamMembers({
    userId: team.organisation.ownerUserId,
    teamId,
    membersToCreate: [
      {
        organisationMemberId: organisationMember.id,
        teamRole: role,
      },
    ],
  });

  return user;
};

export const seedTeamEmail = async ({ email, teamId }: { email: string; teamId: number }) => {
  const [teamEmail] = await db
    .insert(teamEmails)
    .values({
      name: email,
      email,
      teamId,
    })
    .returning();

  return teamEmail;
};

export const unseedTeamEmail = async ({ teamId }: { teamId: number }) => {
  const [teamEmail] = await db.delete(teamEmails).where(eq(teamEmails.teamId, teamId)).returning();

  return assertFound(teamEmail, 'team email');
};

export const seedTeamEmailVerification = async ({ email, teamId }: { email: string; teamId: number }) => {
  const [verification] = await db
    .insert(teamEmailVerifications)
    .values({
      teamId,
      email,
      name: email,
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
      token: Date.now().toString(),
    })
    .returning();

  return verification;
};

export const unseedTeamEmailVerification = async ({ teamId }: { teamId: number }) => {
  const [verification] = await db
    .delete(teamEmailVerifications)
    .where(eq(teamEmailVerifications.teamId, teamId))
    .returning();

  return assertFound(verification, 'team email verification');
};
