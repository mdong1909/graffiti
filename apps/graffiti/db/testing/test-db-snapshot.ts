import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { PGlite } from "@electric-sql/pglite";
import type { TestProject } from "vite-plus/test/node";

import packageJson from "../../package.json";
import { TEST_DB_EXTENSIONS } from "./test-db-extensions";

declare module "vite-plus/test" {
  interface ProvidedContext {
    testDbSnapshotPath: string;
  }
}

const MIGRATIONS_DIR = path.join(import.meta.dirname, "../migrations");

const SNAPSHOT_DIR = path.join(import.meta.dirname, "../../node_modules/.cache/test-db");

/**
 * Makes the migrated, empty database each test file loads, once per run and before any worker starts: starting
 * Postgres and running every migration takes several times as long as loading the result. The file is named after
 * what it was made from, so later runs reuse it until a migration or PGlite changes.
 */
export default async function setup(project: TestProject) {
  const migrations = await readMigrations();
  const hash = createHash("sha256")
    .update(JSON.stringify([packageJson.devDependencies["@electric-sql/pglite"], migrations]))
    .digest("hex");
  const snapshotPath = path.join(SNAPSHOT_DIR, `${hash}.tar`);

  if (!existsSync(snapshotPath)) {
    await mkdir(SNAPSHOT_DIR, { recursive: true });
    await removeOldSnapshots(hash);
    await writeSnapshot(snapshotPath, migrations);
  }

  project.provide("testDbSnapshotPath", snapshotPath);
}

const readMigrations = async () => {
  const files = (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith(".sql"));

  files.sort();

  return Promise.all(files.map((file) => readFile(path.join(MIGRATIONS_DIR, file), "utf8")));
};

const removeOldSnapshots = async (hash: string) => {
  const files = (await readdir(SNAPSHOT_DIR)).filter((file) => !file.startsWith(hash));

  await Promise.all(files.map((file) => rm(path.join(SNAPSHOT_DIR, file), { force: true })));
};

const writeSnapshot = async (snapshotPath: string, migrations: Array<string>) => {
  const pglite = await PGlite.create({
    extensions: TEST_DB_EXTENSIONS,
  });

  for (const migration of migrations) {
    await pglite.exec(migration);
  }

  const snapshot = await pglite.dumpDataDir("none");

  await pglite.close();

  // Moved into place whole, so another run started at the same time never loads half a file.
  const partialPath = `${snapshotPath}.${process.pid}`;

  await writeFile(partialPath, new Uint8Array(await snapshot.arrayBuffer()));
  await rename(partialPath, snapshotPath);
};
