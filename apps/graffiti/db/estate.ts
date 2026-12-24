import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { SuggestionStatus, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { generateDefaultTeamSettings } from "@graffiti/shared/utils/teams.ts";
import { asc, eq, sql } from "drizzle-orm";

import type { Tx } from "./client";
import { db } from "./client";
import { accounts, teamGlobalSettings, teamMembers, teams, users, workAreas } from "./schema/index";

// The migration that added `WorkArea` gave these to the estates there were then.
const STARTING_WORK_AREAS = [
  "Cleaning",
  "Security",
  "Lifts",
  "Landscaping",
  "Pest control",
  "Plumbing and electrical",
  "Fire safety",
  "Building repairs",
  "Insurance",
  "Managing agent",
  "Other",
];

type InsertTeamOptions = {
  ownerUserId: number;
  name: string;
  url: string;
};

/**
 * A team with default settings, the areas of work it starts with, and its owner as an ADMIN member. The app never makes one: the estate comes from
 * `setUpEstate`, and tests make their own.
 */
export const insertTeam = async (tx: Tx, { ownerUserId, name, url }: InsertTeamOptions) => {
  const [settings] = await tx
    .insert(teamGlobalSettings)
    .values({
      ...generateDefaultTeamSettings(),
      id: generateDatabaseId("team_setting"),
    })
    .returning();

  const [team] = await tx
    .insert(teams)
    .values({
      name,
      url,
      ownerUserId,
      teamGlobalSettingsId: settings.id,
    })
    .returning();

  await tx.insert(teamMembers).values({
    id: generateDatabaseId("member"),
    role: TeamMemberRole.ADMIN,
    userId: ownerUserId,
    teamId: team.id,
  });

  await tx.insert(workAreas).values(
    STARTING_WORK_AREAS.map((areaName) => ({
      teamId: team.id,
      name: areaName,
      status: SuggestionStatus.APPROVED,
    })),
  );

  return team;
};

/** The estate's short name when nobody picks one. No address shows it. */
export const DEFAULT_ESTATE_URL = "estate";

export const hasEstate = async () => {
  const [estate] = await db
    .select({
      id: teams.id,
    })
    .from(teams)
    .limit(1);

  return estate !== undefined;
};

// Any fixed number works, as long as nothing else takes the same advisory lock.
const SETUP_LOCK_ID = 7_283_001;

export type SetUpEstateOptions = {
  name: string;
  url: string;
  admin: {
    name: string;
    email: string;

    /**
     * Without one, the admin chooses a password from the "forgot password" link.
     */
    passwordHash?: string;
  };
};

/**
 * Creates the installation's estate and its first admin, who owns it. An installation has one estate, so when
 * there is one already this changes nothing and returns it with `isCreated: false`.
 */
export const setUpEstate = async ({ name, url, admin }: SetUpEstateOptions) => {
  return await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${SETUP_LOCK_ID})`);

    const [existing] = await tx
      .select({
        estate: teams,
        owner: users,
      })
      .from(teams)
      .innerJoin(users, eq(users.id, teams.ownerUserId))
      .orderBy(asc(teams.id))
      .limit(1);

    if (existing) {
      return {
        isCreated: false,
        ...existing,
      };
    }

    const now = new Date();

    const [owner] = await tx
      .insert(users)
      .values({
        name: admin.name,
        email: admin.email.toLowerCase(),
        emailVerified: true,
        role: "user",
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (admin.passwordHash) {
      await tx.insert(accounts).values({
        accountId: String(owner.id),
        providerId: "credential",
        userId: owner.id,
        password: admin.passwordHash,
        createdAt: now,
        updatedAt: now,
      });
    }

    const estate = await insertTeam(tx, {
      ownerUserId: owner.id,
      name,
      url,
    });

    return {
      isCreated: true,
      estate,
      owner,
    };
  });
};
