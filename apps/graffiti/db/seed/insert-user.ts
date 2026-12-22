import { hashPassword } from "@graffiti/server/auth/password-hash.ts";

import type { Tx } from "../client";
import { db } from "../client";
import { accounts, users } from "../schema/index";

type InsertSeedUserOptions = {
  name: string;
  email: string;
  password: string;
  isEmailVerified?: boolean;
  isAdmin?: boolean;
};

const passwordHashes = new Map<string, string>();

/**
 * Hashing is slow on purpose, and nearly every seeded user has the same password.
 */
const hashSeedPassword = (password: string) => {
  const hash = passwordHashes.get(password) ?? hashPassword(password);

  passwordHashes.set(password, hash);

  return hash;
};

export const insertSeedPassword = async (
  tx: Tx,
  { userId, password }: { userId: number; password: string },
) => {
  const now = new Date();

  await tx.insert(accounts).values({
    accountId: String(userId),
    providerId: "credential",
    userId,
    password: hashSeedPassword(password),
    createdAt: now,
    updatedAt: now,
  });
};

/**
 * A user row and its email-and-password account, as Better Auth stores them: no password on the
 * user, a `credential` account whose `accountId` is the user id.
 */
export const insertSeedUser = async ({
  name,
  email,
  password,
  isEmailVerified = true,
  isAdmin = false,
}: InsertSeedUserOptions) => {
  const now = new Date();

  return await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({
        name,
        email: email.toLowerCase(),
        emailVerified: isEmailVerified,
        role: isAdmin ? "admin" : "user",
        createdAt: now,
        updatedAt: now,
        lastSignedIn: now,
      })
      .returning();

    await insertSeedPassword(tx, {
      userId: user.id,
      password,
    });

    return user;
  });
};
