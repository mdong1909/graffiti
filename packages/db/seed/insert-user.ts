import { hashPassword } from "@graffiti/lib/server-only/auth/password-hash";

import { db } from "../src/client";
import { accounts, users } from "../src/schema";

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

    await tx.insert(accounts).values({
      accountId: String(user.id),
      providerId: "credential",
      userId: user.id,
      password: hashSeedPassword(password),
      createdAt: now,
      updatedAt: now,
    });

    return user;
  });
};
