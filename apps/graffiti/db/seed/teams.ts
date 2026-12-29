import { generateDatabaseId } from "@graffiti/shared/id.ts";
import type { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import type { User } from "@graffiti/shared/records/rows.ts";
import { eq } from "drizzle-orm";
import { customAlphabet, nanoid as generateToken } from "nanoid";

import { db } from "../client";
import {
  estateEmails,
  estateEmailVerifications,
  estateMemberInvites,
  estateMembers,
  estates,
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
    estateId: seededTeam.id,
    members: Array.from({ length: createTeamMembers }).map((_, i) => ({
      name: `${teamUrl}-member-${i + 1}`,
      email: `${teamUrl}-member-${i + 1}@${EMAIL_DOMAIN}`,
      role: EstateMemberRole.AGENT,
    })),
  });

  const team = assertFound(
    await db.query.estates.findFirst({
      where: eq(estates.id, seededTeam.id),
      with: {
        teamEmail: true,
        estateGlobalSettings: true,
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
  await db.delete(estates).where(eq(estates.url, teamUrl));
};

type SeedTeamMembersOptions = {
  estateId: number;
  members: Array<{
    email?: string;
    name?: string;
    role: EstateMemberRole;
    isAdmin?: boolean;
    vendorId?: string;
  }>;
};

/**
 * Adds users to a team, making each one (without a team of their own) unless a user with that
 * email already exists.
 */
export const seedTeamMembers = async ({ estateId, members }: SeedTeamMembersOptions) => {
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
      .insert(estateMembers)
      .values({
        id: generateDatabaseId("member"),
        role: member.role,
        isAdmin: member.isAdmin,
        vendorId: member.vendorId,
        userId: user.id,
        estateId,
      })
      .onConflictDoNothing();

    createdMembers.push(user);
  }

  return createdMembers;
};

type SeedTeamMemberOptions = {
  estateId: number;
  role?: EstateMemberRole;
  isAdmin?: boolean;
  name?: string;
  /** Who a contractor works for. */
  vendorId?: string;
};

/**
 * A new user who is a member of `estateId` and owns no team.
 */
export const seedTeamMember = async ({
  estateId,
  name = nanoid(),
  role = EstateMemberRole.AGENT,
  isAdmin,
  vendorId,
}: SeedTeamMemberOptions) => {
  const [user] = await seedTeamMembers({
    estateId,
    members: [
      {
        name,
        role,
        isAdmin,
        vendorId,
      },
    ],
  });

  return user;
};

type SeedInviteOptions = {
  email: string;
  estateId: number;
  role?: EstateMemberRole;
  isAdmin?: boolean;
  status?: EstateMemberInviteStatus;
  expiresAt?: Date;
};

/**
 * An invite as `team.inviteMembers` stores it, without the email. It works for another hour unless told otherwise.
 */
export const seedInvite = async ({
  email,
  estateId,
  role = EstateMemberRole.COUNCIL,
  isAdmin,
  status,
  expiresAt = new Date(Date.now() + 60 * 60 * 1000),
}: SeedInviteOptions) => {
  const [invite] = await db
    .insert(estateMemberInvites)
    .values({
      id: generateDatabaseId("member_invite"),
      token: generateToken(32),
      email,
      estateId,
      role,
      isAdmin,
      status,
      expiresAt,
    })
    .returning();

  return invite;
};

export const seedTeamEmail = async ({ email, estateId }: { email: string; estateId: number }) => {
  const [teamEmail] = await db
    .insert(estateEmails)
    .values({
      name: email,
      email,
      estateId,
    })
    .returning();

  return teamEmail;
};

export const unseedTeamEmail = async ({ estateId }: { estateId: number }) => {
  const [teamEmail] = await db
    .delete(estateEmails)
    .where(eq(estateEmails.estateId, estateId))
    .returning();

  return assertFound(teamEmail, "team email");
};

export const seedTeamEmailVerification = async ({
  email,
  estateId,
}: {
  email: string;
  estateId: number;
}) => {
  const [verification] = await db
    .insert(estateEmailVerifications)
    .values({
      estateId,
      email,
      name: email,
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
      token: Date.now().toString(),
    })
    .returning();

  return verification;
};

export const unseedTeamEmailVerification = async ({ estateId }: { estateId: number }) => {
  const [verification] = await db
    .delete(estateEmailVerifications)
    .where(eq(estateEmailVerifications.estateId, estateId))
    .returning();

  return assertFound(verification, "team email verification");
};

/**
 * A new user who runs nothing: a member of someone else's team. `seedUser` makes the owner of a team, who is an
 * admin.
 */
export const seedNonAdmin = async (role: EstateMemberRole = EstateMemberRole.AGENT) => {
  const { team } = await seedUser();
  const user = await seedTeamMember({ estateId: team.id, role });

  return {
    user,
    team,
  };
};
