import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { users } from "../../../db/schema/index";

export type UpdateUserOptions = {
  id: number;
  name: string | null | undefined;
};

/**
 * Changes a person's name. Their email is not editable: it was proved when they took up their invite, and changing it
 * would hand the account to an address nobody invited. Their role is changed on their membership.
 */
export const updateUser = async ({ id, name }: UpdateUserOptions) => {
  const [user] = await db
    .update(users)
    .set({
      name: name ?? undefined,
      updatedAt: new Date(),
    })
    .where(eq(users.id, id))
    .returning({
      id: users.id,
    });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User not found",
    });
  }
};
