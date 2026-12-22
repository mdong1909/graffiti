import { db } from "@graffiti/db";
import { users } from "@graffiti/db/schema";
import { eq } from "drizzle-orm";

import { AppError, AppErrorCode } from "../../errors/app-error";

export interface GetUserByEmailOptions {
  email: string;
}

export const getUserByEmail = async ({ email }: GetUserByEmailOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.email, email.toLowerCase()),
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  return user;
};
