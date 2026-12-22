import fs from "node:fs";
import path from "node:path";

import { seedReferenceData } from "./reference-data";

const seedDatabase = async () => {
  await seedReferenceData();

  const files = fs.readdirSync(__dirname);

  for (const file of files) {
    const stat = fs.statSync(path.join(__dirname, file));

    if (stat.isFile() && file !== "seed-database.ts") {
      const mod: unknown = await import(path.join(__dirname, file));

      if (hasSeedDatabase(mod)) {
        console.log(`[SEEDING]: ${file}`);

        try {
          await mod.seedDatabase();
        } catch (error) {
          console.log(`[SEEDING]: Seed failed for ${file}`);
          console.error(error);
        }
      }
    }
  }
};

const hasSeedDatabase = (mod: unknown): mod is { seedDatabase: () => Promise<void> } =>
  typeof mod === "object" &&
  mod !== null &&
  "seedDatabase" in mod &&
  typeof mod.seedDatabase === "function";

seedDatabase()
  .then(() => {
    console.log("Database seeded");
    process.exit(0);
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
