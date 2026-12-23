import { db } from "../client";
import { siteSettings } from "../schema/index";

export const seedReferenceData = async () => {
  await db
    .insert(siteSettings)
    .values({
      id: "site.banner",
      enabled: false,
      data: {
        content: "This is a test banner",
        tone: "info",
      },
    })
    .onConflictDoNothing();
};
