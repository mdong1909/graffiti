import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { ADMIN_ROLE } from "@graffiti/shared/utils/is-admin.ts";
import { generateDefaultTeamSettings } from "@graffiti/shared/utils/teams.ts";
import { asc, eq, sql } from "drizzle-orm";

import type { Tx } from "./client";
import { db } from "./client";
import { teamGlobalSettings, teamMembers, teams, users } from "./schema/index";

type InsertTeamOptions = {
  ownerUserId: number;
  name: string;
  url: string;
};

/**
 * A team with default settings and its owner as an ADMIN member. The app never makes one: the estate comes from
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

  return team;
};

// Any fixed number works, as long as nothing else takes the same advisory lock.
const SETUP_LOCK_ID = 7_283_001;

export type SetUpEstateOptions = {
  name: string;
  url: string;
  admin: {
    name: string;
    email: string;
  };
};

/**
 * Creates the installation's estate and its first admin, who owns it. An installation has one estate, so when
 * there is one already this changes nothing and returns it with `isCreated: false`.
 *
 * The admin gets no password here. They choose one from the "forgot password" link.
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
        role: ADMIN_ROLE,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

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
