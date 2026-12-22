import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { getConfig } from "@graffiti/shared/utils/config.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { users } from "../../../../db/schema/index";
import { createPersonalTeam } from "../../team/create-team";

export const deletedServiceAccountEmail = () => {
  const configuredEmail = getConfig().DELETED_SERVICE_ACCOUNT_EMAIL;

  if (configuredEmail) {
    return configuredEmail;
  }

  const { hostname } = new URL(getAppUrl());

  return `deleted-account@${hostname}`;
};

/**
 * The account orphaned envelopes move to when a team or user is deleted. It is created
 * the first time it is needed, so a fresh database needs no seed or migration for it.
 */
export const deletedAccountServiceAccount = async () => {
  const existing = await findDeletedAccountServiceAccount();

  if (existing?.ownedTeams[0]) {
    return existing;
  }

  const userId = existing?.id ?? (await insertDeletedAccountServiceUser());

  await createPersonalTeam({
    userId,
    throwErrorOnTeamCreationFailure: true,
  });

  const serviceAccount = await findDeletedAccountServiceAccount();

  if (!serviceAccount?.ownedTeams[0]) {
    throw new Error("Could not create the deleted account service account");
  }

  return serviceAccount;
};

const findDeletedAccountServiceAccount = async () =>
  await db.query.users.findFirst({
    where: eq(users.email, deletedServiceAccountEmail()),
    columns: {
      id: true,
      email: true,
    },
    with: {
      ownedTeams: {
        columns: {
          id: true,
        },
      },
    },
  });

// No credential account: nobody signs in as it.
const insertDeletedAccountServiceUser = async () => {
  const email = deletedServiceAccountEmail();
  const now = new Date();

  const [inserted] = await db
    .insert(users)
    .values({
      name: "Deleted Account",
      email,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({
      target: users.email,
    })
    .returning({
      id: users.id,
    });

  if (inserted) {
    return inserted.id;
  }

  const concurrentlyInserted = await findDeletedAccountServiceAccount();

  if (!concurrentlyInserted) {
    throw new Error("Could not create the deleted account service account");
  }

  return concurrentlyInserted.id;
};
