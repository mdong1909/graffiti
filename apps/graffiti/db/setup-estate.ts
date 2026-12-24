import { existsSync } from "node:fs";
import { parseArgs } from "node:util";

import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { ZTeamUrlSchema } from "@graffiti/shared/types/team-url.ts";
import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { z } from "zod";

import { closeNodeDb } from "./client";
import { DEFAULT_ESTATE_URL, setUpEstate } from "./estate";

const USAGE = `Creates this installation's estate and its first admin.

  pnpm run setup:estate --name "Harbour View" --admin-name "Ada Tan" --admin-email ada@example.com

  --name         The estate's name
  --admin-name   The first admin's full name
  --admin-email  The first admin's email
  --url          The estate's short name, in small letters (default: estate)

It writes to DATABASE_URL, from the environment or else from apps/graffiti/.env. Running it again changes nothing.`;

const ZSetupOptionsSchema = z.object({
  name: ZNameSchema,
  url: ZTeamUrlSchema,
  "admin-name": ZNameSchema,
  "admin-email": zEmail().trim().toLowerCase(),
});

const run = async () => {
  if (existsSync(".env")) {
    process.loadEnvFile(".env");
  }

  const { values } = parseArgs({
    // pnpm passes a `--` typed before the options on to the script.
    args: process.argv.slice(2).filter((arg) => arg !== "--"),
    options: {
      name: {
        type: "string",
      },
      url: {
        type: "string",
        default: DEFAULT_ESTATE_URL,
      },
      "admin-name": {
        type: "string",
      },
      "admin-email": {
        type: "string",
      },
    },
  });

  const options = ZSetupOptionsSchema.safeParse(values);

  if (!options.success) {
    const problems = options.error.issues.map(
      (issue) => `  --${issue.path.join(".")}: ${issue.message}`,
    );

    console.error([...problems, "", USAGE].join("\n"));

    return 1;
  }

  const { name, url, "admin-name": adminName, "admin-email": adminEmail } = options.data;

  const { isCreated, estate, owner } = await setUpEstate({
    name,
    url,
    admin: {
      name: adminName,
      email: adminEmail,
    },
  });

  if (isCreated) {
    console.log(`Created the estate "${estate.name}".`);
    console.log(
      `${owner.email} is its first admin and has no password yet. They choose one at /forgot-password.`,
    );

    return 0;
  }

  console.log(
    `The estate "${estate.name}" already exists, owned by ${owner.email}. Nothing was changed.`,
  );

  // Someone who asked for a different estate should not read this as having worked.
  return owner.email === adminEmail && estate.name === name ? 0 : 1;
};

try {
  process.exitCode = await run();
} catch (error) {
  // A database error can carry the connection details, so only its message is printed.
  console.error(error instanceof Error ? error.message : "The setup failed.");
  process.exitCode = 1;
} finally {
  await closeNodeDb();
}
