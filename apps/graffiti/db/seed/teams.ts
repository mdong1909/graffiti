import { generateDatabaseId } from "@graffiti/shared/id.ts";
import type { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import type { User } from "@graffiti/shared/records/rows.ts";
import { eq } from "drizzle-orm";
import { customAlphabet, nanoid as generateToken } from "nanoid";

import { db } from "../client";
import {
  teamEmails,
  teamEmailVerifications,
  teamMemberInvites,
  teamMembers,
  teams,
  users,
} from "../schema/index";
import { insertSeedTeam } from "./insert-team";
import { insertSeedUser } from "./insert-user";
import { seedTestEmail, seedUser } from "./users";
import { assertFound } from "./utils";

const EMAIL_DOMAIN = `test.graffiti.test`;
const nanoid = customAlphabet("1234567890abcdef", 10);

type SeedTeamOptions = {
  createTeamMembers?: number;
  createTeamEmail?: true | string;
};

/**
 * A team owned by a new user named "Owner", with `createTeamMembers` extra users as agents.
 * `members` lists those extra users in the order they were made; the owner is not in it.
 */
export const seedTeam = async ({
  createTeamMembers = 0,
  createTeamEmail,
}: SeedTeamOptions = {}) => {
  const { user: owner, team: seededTeam } = await seedUser({
    name: "Owner",
    teamEmail: createTeamEmail === true ? `${nanoid()}@${EMAIL_DOMAIN}` : createTeamEmail,
  });

  const teamUrl = seededTeam.url;

  const members = await seedTeamMembers({
    teamId: seededTeam.id,
    members: Array.from({ length: createTeamMembers }).map((_, i) => ({
      name: `${teamUrl}-member-${i + 1}`,
      email: `${teamUrl}-member-${i + 1}@${EMAIL_DOMAIN}`,
      role: TeamMemberRole.AGENT,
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
};

/**
 * Another team for a user who already has one. Only tests have more than one team.
 */
export const seedTeamForOwner = async ({ ownerUserId, name, url }: SeedTeamForOwnerOptions) => {
  const teamUrl = url ?? `team-${nanoid()}`;

  return await insertSeedTeam({
    ownerUserId,
    name: name ?? teamUrl,
    url: teamUrl,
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
    isAdmin?: boolean;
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
        isAdmin: member.isAdmin,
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
  isAdmin?: boolean;
  name?: string;
};

/**
 * A new user who is a member of `teamId` and owns no team.
 */
export const seedTeamMember = async ({
  teamId,
  name = nanoid(),
  role = TeamMemberRole.AGENT,
  isAdmin,
}: SeedTeamMemberOptions) => {
  const [user] = await seedTeamMembers({
    teamId,
    members: [
      {
        name,
        role,
        isAdmin,
      },
    ],
  });

  return user;
};

type SeedInviteOptions = {
  email: string;
  teamId: number;
  role?: TeamMemberRole;
  isAdmin?: boolean;
  status?: TeamMemberInviteStatus;
  expiresAt?: Date;
};

/**
 * An invite as `team.inviteMembers` stores it, without the email. It works for another hour unless told otherwise.
 */
export const seedInvite = async ({
  email,
  teamId,
  role = TeamMemberRole.COUNCIL,
  isAdmin,
  status,
  expiresAt = new Date(Date.now() + 60 * 60 * 1000),
}: SeedInviteOptions) => {
  const [invite] = await db
    .insert(teamMemberInvites)
    .values({
      id: generateDatabaseId("member_invite"),
      token: generateToken(32),
      email,
      teamId,
      role,
      isAdmin,
      status,
      expiresAt,
    })
    .returning();

  return invite;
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

/**
 * A new user who runs nothing: a member of someone else's team. `seedUser` makes the owner of a team, who is an
 * admin.
 */
export const seedNonAdmin = async (role: TeamMemberRole = TeamMemberRole.AGENT) => {
  const { team } = await seedUser();
  const user = await seedTeamMember({ teamId: team.id, role });

  return {
    user,
    team,
  };
};
