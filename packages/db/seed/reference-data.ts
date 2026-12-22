import { db } from "../src/client";
import { siteSettings } from "../src/schema";

export const seedReferenceData = async () => {
  await db
    .insert(siteSettings)
    .values({
      id: "site.banner",
      enabled: false,
      data: {
        content: "This is a test banner",
        bgColor: "#000000",
        textColor: "#ffffff",
      },
    })
    .onConflictDoNothing();
};
