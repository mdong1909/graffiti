import { verifyPasswordHash } from "@graffiti/server/auth/password-hash.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { accounts } from "../../../db/schema/index";

type VerifyPasswordOptions = {
  userId: number;
  password: string;
};

/**
 * Whether `password` is the one on the user's email-and-password (`credential`) account.
 */
export const verifyPassword = async ({ userId, password }: VerifyPasswordOptions) => {
  const account = await db.query.accounts.findFirst({
    where: and(eq(accounts.userId, userId), eq(accounts.providerId, "credential")),
    columns: {
      password: true,
    },
  });

  if (!account?.password) {
    return false;
  }

  return verifyPasswordHash({ hash: account.password, password });
};
