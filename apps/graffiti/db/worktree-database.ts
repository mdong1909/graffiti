import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

// Local Postgres from `docker/development/compose.yml`.
export const LOCAL_DATABASE_URL = "postgres://documenso:password@127.0.0.1:54320/documenso";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

const POSTGRES_NAME_LIMIT = 63;

type DatabaseProblemOptions = {
  /** `DATABASE_URL` in the checkout's `.env`, the one `void db seed` resets. */
  fileUrl: string | undefined;
  /** `DATABASE_URL` in the process, the one the seeds and test helpers write to. */
  processUrl: string | undefined;
  /** The databases of the main checkout, or null when this is the main checkout. */
  mainUrls: Array<string> | null;
};

/** Says why resetting the database would harm another one, or returns null when it is safe. */
export const findDatabaseProblem = ({ fileUrl, processUrl, mainUrls }: DatabaseProblemOptions) => {
  if (mainUrls && !fileUrl) {
    return "This worktree has no DATABASE_URL in apps/graffiti/.env. Run `pnpm run setup:worktree` first.";
  }

  if (mainUrls && fileUrl && mainUrls.some((mainUrl) => isSameDatabase(mainUrl, fileUrl))) {
    return "This worktree's apps/graffiti/.env names the main checkout's database, which seeding would wipe. Delete that .env and run `pnpm run setup:worktree`.";
  }

  if (fileUrl && processUrl && !isSameDatabase(fileUrl, processUrl)) {
    return "DATABASE_URL in the shell names another database than apps/graffiti/.env. `void db seed` resets the one in .env, so unset it in the shell.";
  }

  return null;
};

export const checkCheckoutDatabase = (repoDir: string, processUrl: string | undefined) =>
  findDatabaseProblem({
    fileUrl: readAppEnv(repoDir).DATABASE_URL,
    processUrl,
    mainUrls: getMainDatabaseUrls(repoDir),
  });

/** The main checkout's folder when `repoDir` is a linked git worktree, otherwise null. */
export const findMainCheckout = (repoDir: string) => {
  const gitPath = path.join(repoDir, ".git");

  if (!existsSync(gitPath) || statSync(gitPath).isDirectory()) {
    return null;
  }

  return parseMainCheckout(readFileSync(gitPath, "utf8"), repoDir);
};

/** Reads the `.git` file of a linked worktree. A submodule has one too, but points into `modules`. */
export const parseMainCheckout = (gitFile: string, repoDir: string) => {
  const gitDir = /^gitdir: (.+)$/m.exec(gitFile)?.[1]?.trim();

  if (!gitDir) {
    return null;
  }

  const worktreesDir = path.dirname(path.resolve(repoDir, gitDir));

  if (path.basename(worktreesDir) !== "worktrees") {
    return null;
  }

  return path.resolve(worktreesDir, "../..");
};

export const getAppEnvPath = (repoDir: string) => path.join(repoDir, "apps/graffiti/.env");

export const readAppEnv = (repoDir: string): NodeJS.Dict<string> => {
  const envPath = getAppEnvPath(repoDir);

  return existsSync(envPath) ? parseEnv(readFileSync(envPath, "utf8")) : {};
};

// The hash keeps worktrees whose folders share a name in different places apart.
export const getWorktreeDatabaseName = (repoDir: string) => {
  const slug = path
    .basename(repoDir)
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "_");
  const suffix = `_${createHash("sha256").update(repoDir).digest("hex").slice(0, 8)}`;

  return `graffiti_wt_${slug}`.slice(0, POSTGRES_NAME_LIMIT - suffix.length) + suffix;
};

const getMainDatabaseUrls = (repoDir: string) => {
  const mainCheckout = findMainCheckout(repoDir);

  if (!mainCheckout) {
    return null;
  }

  const mainUrl = readAppEnv(mainCheckout).DATABASE_URL;

  return mainUrl ? [LOCAL_DATABASE_URL, mainUrl] : [LOCAL_DATABASE_URL];
};

const isSameDatabase = (left: string, right: string) =>
  getDatabaseAddress(left) === getDatabaseAddress(right);

const getDatabaseAddress = (databaseUrl: string) => {
  const { hostname, port, pathname } = new URL(databaseUrl);
  const host = LOCAL_HOSTS.has(hostname) ? "localhost" : hostname;

  return `${host}:${port || "5432"}${decodeURIComponent(pathname)}`;
};
