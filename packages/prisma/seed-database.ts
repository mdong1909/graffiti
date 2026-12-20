import fs from 'node:fs';
import path from 'node:path';

const seedDatabase = async () => {
  const files = fs.readdirSync(path.join(__dirname, './seed'));

  for (const file of files) {
    const stat = fs.statSync(path.join(__dirname, './seed', file));

    if (stat.isFile()) {
      const mod: unknown = await import(path.join(__dirname, './seed', file));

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
  typeof mod === 'object' && mod !== null && 'seedDatabase' in mod && typeof mod.seedDatabase === 'function';

seedDatabase()
  .then(() => {
    console.log('Database seeded');
    process.exit(0);
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
