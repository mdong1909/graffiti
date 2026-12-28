import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { generateDefaultTeamSettings } from "@graffiti/shared/utils/teams.ts";
import { asc, eq, sql } from "drizzle-orm";

import type { Tx } from "./client";
import { db } from "./client";
import {
  accounts,
  categories,
  estateGlobalSettings,
  estateMembers,
  estates,
  users,
} from "./schema/index";

// What every new estate starts with. The aliases are the starter tags (`starterTags`) that one of these already covers,
// so the AI uses it instead of adding a second tag for the same thing.
const STARTING_CATEGORIES = [
  {
    name: "Finance",
    color: "green",
    description:
      "The estate's money records: monthly financial statements with any bank statements and ledgers attached, payment listings with their invoices, budgets and audits",
  },
  {
    name: "Meeting",
    color: "yellow",
    aliases: ["Meeting minutes"],
    description: "The notice, agenda or minutes of a council meeting or general meeting",
  },
  {
    name: "Cleaning",
    color: "cyan",
    description: "Contracts, quotations, invoices and reports for cleaning the estate",
  },
  {
    name: "Security",
    color: "indigo",
    description: "Contracts, quotations, invoices and reports for security guards and systems",
  },
  {
    name: "Lifts",
    color: "plum",
    description: "Contracts, quotations, invoices and reports for lift maintenance and repair",
  },
  {
    name: "Landscaping",
    color: "lime",
    description: "Contracts, quotations, invoices and reports for gardening and landscaping",
  },
  {
    name: "Pest control",
    color: "teal",
    description: "Contracts, quotations, invoices and reports for pest control",
  },
  {
    name: "Plumbing and electrical",
    color: "cyan",
    aliases: ["Plumbing", "Electrical"],
    description: "Contracts, quotations, invoices and reports for plumbing and electrical work",
  },
  {
    name: "Fire safety",
    color: "pink",
    description:
      "Contracts, quotations, invoices and reports for fire alarms, extinguishers and fire safety",
  },
  {
    name: "Building repairs",
    color: "violet",
    aliases: ["Repairs"],
    description:
      "Contracts, quotations, invoices and reports for small repairs to the building, such as leaks, doors and tiles, but not a project to repair and repaint the whole estate",
  },
  {
    name: "Insurance",
    color: "blue",
    description: "The estate's insurance policies, certificates and claims",
  },
  {
    name: "Managing agent",
    color: "grape",
    description: "The managing agent's appointment, contract and fees",
  },
] satisfies Array<Omit<typeof categories.$inferInsert, "estateId">>;

type InsertTeamOptions = {
  ownerUserId: number;
  name: string;
  url: string;
};

/**
 * A team with default settings, the categories it starts with, and its owner as an ADMIN member. The app never makes one: the estate comes from
 * `setUpEstate`, and tests make their own.
 */
export const insertTeam = async (tx: Tx, { ownerUserId, name, url }: InsertTeamOptions) => {
  const [settings] = await tx
    .insert(estateGlobalSettings)
    .values({
      ...generateDefaultTeamSettings(),
      id: generateDatabaseId("estate_setting"),
    })
    .returning();

  const [team] = await tx
    .insert(estates)
    .values({
      name,
      url,
      ownerUserId,
      estateGlobalSettingsId: settings.id,
    })
    .returning();

  await tx.insert(estateMembers).values({
    id: generateDatabaseId("member"),
    role: EstateMemberRole.AGENT,
    isAdmin: true,
    userId: ownerUserId,
    estateId: team.id,
  });

  await tx.insert(categories).values(
    STARTING_CATEGORIES.map((category) => ({
      estateId: team.id,
      ...category,
    })),
  );

  return team;
};

/** The estate's short name when nobody picks one. No address shows it. */
export const DEFAULT_ESTATE_URL = "estate";

export const hasEstate = async () => {
  const [estate] = await db
    .select({
      id: estates.id,
    })
    .from(estates)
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
        estate: estates,
        owner: users,
      })
      .from(estates)
      .innerJoin(users, eq(users.id, estates.ownerUserId))
      .orderBy(asc(estates.id))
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
