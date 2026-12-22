import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { TeamMemberRole, TeamType } from "@graffiti/shared/records/enums.ts";
import type { User } from "@graffiti/shared/records/rows.ts";
import { eq } from "drizzle-orm";
import { customAlphabet } from "nanoid";

import { db } from "../client";
import { teamEmails, teamEmailVerifications, teamMembers, teams, users } from "../schema/index";
import { insertSeedTeam } from "./insert-team";
import { insertSeedUser } from "./insert-user";
import { seedTestEmail, seedUser } from "./users";
import { assertFound } from "./utils";

const EMAIL_DOMAIN = `test.graffiti.test`;
const nanoid = customAlphabet("1234567890abcdef", 10);

type SeedTeamOptions = {
  createTeamMembers?: number;
  createTeamEmail?: true | string;
  isPersonalTeam?: boolean;
};

/**
 * A team owned by a new user named "Owner", with `createTeamMembers` extra users as MEMBERs.
 * `members` lists those extra users in the order they were made; the owner is not in it.
 */
export const seedTeam = async ({
  createTeamMembers = 0,
  createTeamEmail,
  isPersonalTeam,
}: SeedTeamOptions = {}) => {
  const { user: owner, team: seededTeam } = await seedUser({
    name: "Owner",
    teamEmail: createTeamEmail === true ? `${nanoid()}@${EMAIL_DOMAIN}` : createTeamEmail,
    isPersonalTeam,
  });

  const teamUrl = seededTeam.url;

  const members = await seedTeamMembers({
    teamId: seededTeam.id,
    members: Array.from({ length: createTeamMembers }).map((_, i) => ({
      name: `${teamUrl}-member-${i + 1}`,
      email: `${teamUrl}-member-${i + 1}@${EMAIL_DOMAIN}`,
      role: TeamMemberRole.MEMBER,
    })),
  });

  const team = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, seededTeam.id),
      with: {
        teamEmail: true,
        teamGlobalSettings: true,
        members: {
          with: {
            user: true,
          },
        },
      },
    }),
    "team",
  );

  return {
    owner,
    team,
    members,
  };
};

type SeedTeamForOwnerOptions = {
  ownerUserId: number;
  name?: string;
  url?: string;
  type?: TeamType;
};

/**
 * Another team for a user who already has one, as when a signed-up user creates a team.
 */
export const seedTeamForOwner = async ({
  ownerUserId,
  name,
  url,
  type = TeamType.TEAM,
}: SeedTeamForOwnerOptions) => {
  const teamUrl = url ?? `team-${nanoid()}`;

  return await insertSeedTeam({
    ownerUserId,
    name: name ?? teamUrl,
    url: teamUrl,
    type,
  });
};

export const unseedTeam = async (teamUrl: string) => {
  await db.delete(teams).where(eq(teams.url, teamUrl));
};

type SeedTeamMembersOptions = {
  teamId: number;
  members: Array<{
    email?: string;
    name?: string;
    role: TeamMemberRole;
  }>;
};

/**
 * Adds users to a team, making each one (without a team of their own) unless a user with that
 * email already exists.
 */
export const seedTeamMembers = async ({ teamId, members }: SeedTeamMembersOptions) => {
  const createdMembers: Array<User> = [];

  for (const member of members) {
    const email = (member.email ?? seedTestEmail()).toLowerCase();

    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    const user =
      existingUser ??
      (await insertSeedUser({
        name: member.name ?? "Test user",
        email,
        password: "password",
      }));

    await db
      .insert(teamMembers)
      .values({
        id: generateDatabaseId("member"),
        role: member.role,
        userId: user.id,
        teamId,
      })
      .onConflictDoNothing();

    createdMembers.push(user);
  }

  return createdMembers;
};

type SeedTeamMemberOptions = {
  teamId: number;
  role?: TeamMemberRole;
  name?: string;
};

/**
 * A new user, with a team of their own, who is also a member of `teamId`.
 */
export const seedTeamMember = async ({
  teamId,
  name,
  role = TeamMemberRole.ADMIN,
}: SeedTeamMemberOptions) => {
  const { user } = await seedUser({ name });

  await seedTeamMembers({
    teamId,
    members: [
      {
        email: user.email,
        role,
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

  return assertFound(teamEmail, "team email");
};

export const seedTeamEmailVerification = async ({
  email,
  teamId,
}: {
  email: string;
  teamId: number;
}) => {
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

  return assertFound(verification, "team email verification");
};
