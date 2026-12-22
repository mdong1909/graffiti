import { prefixedId } from "@graffiti/shared/id.ts";

import { db } from "../client";
import { insertTeam } from "../estate";

type InsertSeedTeamOptions = {
  ownerUserId: number;
  name?: string;
  url?: string;
};

/**
 * Another team in the same database. An installation has only one, but each E2E test works in its own.
 */
export const insertSeedTeam = async ({
  ownerUserId,
  name = "Test Team",
  url = prefixedId("team"),
}: InsertSeedTeamOptions) =>
  await db.transaction(
    async (tx) =>
      await insertTeam(tx, {
        ownerUserId,
        name,
        url,
      }),
  );
