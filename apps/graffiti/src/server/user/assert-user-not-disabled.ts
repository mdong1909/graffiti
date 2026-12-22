import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Db, Tx } from "../../../db/client";
import { envelopes, users } from "../../../db/schema/index";

/**
 * Throws if the supplied user object is disabled.
 *
 * Synchronous variant for hot paths where the `disabled` field has already
 * been loaded (e.g. TRPC middleware where the user comes from the session
 * query or API token lookup).
 */
export const assertUserNotDisabled = (user: { banned: boolean | null }): void => {
  if (user.banned) {
    throw new AppError("ACCOUNT_DISABLED", {
      message: "Account disabled",
      statusCode: 403,
    });
  }
};

export type AssertUserNotDisabledByIdOptions = {
  userId: number;
  client?: Db | Tx;
};

/**
 * Throws if the user with the given id does not exist or is disabled.
 *
 * Used as a defence-in-depth guard for sign-in chokepoints and server-side
 * actions that should not be performed on behalf of a disabled account
 * (e.g. creating or sending documents). It deliberately re-queries from the
 * database rather than relying on cached context so a freshly-disabled user
 * cannot continue to act through a stale session or token.
 */
export const assertUserNotDisabledById = async ({
  userId,
  client = db,
}: AssertUserNotDisabledByIdOptions): Promise<void> => {
  const user = await getUserDisabledStatus({ userId, client });

  assertUserNotDisabled(user);
};

export type AssertSenderNotDisabledOptions = {
  envelopeId: string;
};

/**
 * Recipient-side counterpart to `assertUserNotDisabledById`. It looks the sender up now rather than taking the one the
 * caller read, because switching an account off moves its open contracts to an admin.
 */
export const assertSenderNotDisabled = async ({
  envelopeId,
}: AssertSenderNotDisabledOptions): Promise<void> => {
  const [sender] = await db
    .select({
      banned: users.banned,
    })
    .from(envelopes)
    .innerJoin(users, eq(users.id, envelopes.userId))
    .where(eq(envelopes.id, envelopeId));

  if (sender?.banned) {
    throw new AppError(AppErrorCode.SENDER_DISABLED, {
      message: "Sender account disabled",
      statusCode: 403,
    });
  }
};

const getUserDisabledStatus = async ({ userId, client }: { userId: number; client: Db | Tx }) => {
  const user = await client.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      banned: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User not found",
      statusCode: 404,
    });
  }

  return user;
};
