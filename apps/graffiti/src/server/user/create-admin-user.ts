import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { users } from "../../../db/schema/index";

export type CreateAdminUserOptions = {
  name: string;
  email: string;
};

/**
 * Create a user for admin-initiated flows.
 *
 * Unlike normal signup, this function:
 * - Creates no credential account; the person sets a password from the link the caller emails
 * - Marks the email as verified immediately because this route is only called by admins
 * - Does NOT create a personal team (the user will be added to an existing team)
 */
export const createAdminUser = async ({ name, email }: CreateAdminUserOptions) => {
  const userExists = await db.query.users.findFirst({
    where: eq(users.email, email.toLowerCase()),
  });

  if (userExists) {
    throw new AppError(AppErrorCode.ALREADY_EXISTS, {
      message: "User with this email already exists",
    });
  }

  const now = new Date();

  const [user] = await db
    .insert(users)
    .values({
      name,
      email: email.toLowerCase(),
      emailVerified: true,
      role: "user",
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  return user;
};
