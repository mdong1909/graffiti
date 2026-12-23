import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { parseArgs } from "node:util";

import { Client, escapeIdentifier } from "pg";

import {
  checkCheckoutDatabase,
  findMainCheckout,
  getAppEnvPath,
  getWorktreeDatabaseName,
  LOCAL_DATABASE_URL,
  readAppEnv,
} from "./worktree-database";

const REPO_DIR = path.join(import.meta.dirname, "../../..");

const FIRST_PORT = 3100;
const LAST_PORT = 3999;

// The E2E suite's stand-in identity provider listens this far above the app's port.
const OIDC_PORT_OFFSET = 1000;

const run = async () => {
  const { values } = parseArgs({
    options: {
      check: {
        type: "boolean",
        default: false,
      },
    },
  });

  if (values.check) {
    return reportProblem(checkCheckoutDatabase(REPO_DIR, process.env.DATABASE_URL));
  }

  const mainCheckout = findMainCheckout(REPO_DIR);

  if (!mainCheckout) {
    return reportProblem("This is the main checkout. Run setup:worktree in a git worktree.");
  }

  const envPath = getAppEnvPath(REPO_DIR);

  if (existsSync(envPath)) {
    const problem = checkCheckoutDatabase(REPO_DIR, undefined);

    if (!problem) {
      console.log(
        "apps/graffiti/.env already names this worktree's own database. Nothing changed.",
      );
    }

    return reportProblem(problem);
  }

  const databaseName = getWorktreeDatabaseName(REPO_DIR);
  const port = await findFreePort(listTakenPorts(mainCheckout));

  await createDatabase(databaseName);

  // `wx` refuses to replace a file that appeared since the check above.
  writeFileSync(envPath, formatEnv(databaseName, port), { flag: "wx" });

  console.log(`Created the database ${databaseName} and apps/graffiti/.env, with port ${port}.`);
  console.log(
    "Seed it with `pnpm run db:seed`. The E2E suite seeds it and uses the port by itself.",
  );
  console.log(`To open the app: \`pnpm exec vp dev --port ${port}\` in apps/graffiti.`);

  return 0;
};

const reportProblem = (problem: string | null) => {
  if (problem) {
    console.error(problem);
  }

  return problem ? 1 : 0;
};

const createDatabase = async (name: string) => {
  const adminUrl = new URL(LOCAL_DATABASE_URL);
  adminUrl.pathname = "/postgres";

  const client = new Client({
    connectionString: adminUrl.href,
  });

  try {
    await client.connect();
  } catch (error) {
    throw new Error("The local Postgres is not running. Start it with `pnpm run dx:up`.", {
      cause: error,
    });
  }

  try {
    const existing = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);

    if (existing.rowCount === 0) {
      await client.query(`CREATE DATABASE ${escapeIdentifier(name)}`);
    }
  } finally {
    await client.end();
  }
};

/** The ports other worktrees were given, so two that are not running yet don't share one. */
const listTakenPorts = (mainCheckout: string) => {
  const worktreesDir = path.join(mainCheckout, ".git/worktrees");

  return readdirSync(worktreesDir).flatMap((name) => {
    const gitDirFile = path.join(worktreesDir, name, "gitdir");

    if (!existsSync(gitDirFile)) {
      return [];
    }

    const repoDir = path.dirname(readFileSync(gitDirFile, "utf8").trim());
    const port = Number(readAppEnv(repoDir).E2E_PORT);

    return port ? [port] : [];
  });
};

const findFreePort = async (takenPorts: Array<number>) => {
  for (let port = FIRST_PORT; port <= LAST_PORT; port++) {
    if (
      !takenPorts.includes(port) &&
      (await isPortFree(port)) &&
      (await isPortFree(port + OIDC_PORT_OFFSET))
    ) {
      return port;
    }
  }

  throw new Error(`No free port between ${FIRST_PORT} and ${LAST_PORT}.`);
};

const isPortFree = async (port: number) =>
  await new Promise<boolean>((resolve) => {
    const server = createServer();

    server.once("error", () => resolve(false));
    server.listen(port, () => server.close(() => resolve(true)));
  });

const formatEnv = (databaseName: string, port: number) => {
  const databaseUrl = new URL(LOCAL_DATABASE_URL);
  databaseUrl.pathname = `/${databaseName}`;

  // Test values only, the same as CI's. Never copy keys from the main checkout's `.env`.
  return `# Written by \`pnpm run setup:worktree\` for this worktree only.
DATABASE_URL=${databaseUrl.href}
E2E_PORT=${port}
APP_URL=http://localhost:${port}
EMAIL_FROM=graffiti+noreply@localhost.test
DANGEROUS_BYPASS_RATE_LIMITS=true
AUTH_TRUSTED_KEY=e2e-trusted-key
ENCRYPTION_KEY=CAFEBABE
ENCRYPTION_SECONDARY_KEY=DEADBEEF
SIGNING_TRANSPORT=local
VITE_DOCUMENT_SIZE_UPLOAD_LIMIT=5
`;
};

try {
  process.exitCode = await run();
} catch (error) {
  // A database error can carry the connection details, so only its message is printed.
  console.error(error instanceof Error ? error.message : "The setup failed.");
  process.exitCode = 1;
}
