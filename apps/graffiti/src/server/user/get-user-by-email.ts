import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { users } from "../../../db/schema/index";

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
