import { asc } from "drizzle-orm";

import { db } from "../../client";
import { estates } from "../../schema/index";
import { assertFound } from "../utils";
import type { SeedFileStore } from "./environment";
import { setUpDemoEnvironment } from "./environment";
import { addPeople } from "./people";
import { tellStory } from "./story";

/**
 * Two months in the life of the estate the initial seed made, with something in every state each tool has. Everything
 * is written with the app's own functions, so its events, feed posts and notifications are the ones people would get.
 */
export const seedDemo = async (store?: SeedFileStore) => {
  const estate = assertFound(
    await db.query.estates.findFirst({
      orderBy: asc(estates.id),
      columns: {
        id: true,
      },
    }),
    "estate",
  );

  const { takeBidToken, dispose } = await setUpDemoEnvironment(store);

  try {
    await tellStory({
      estateId: estate.id,
      people: await addPeople(estate.id),
      takeBidToken,
    });
  } finally {
    dispose();
  }
};
