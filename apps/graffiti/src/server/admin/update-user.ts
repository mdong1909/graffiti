import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { users } from "../../../db/schema/index";

export type UpdateUserOptions = {
  id: number;
  name: string | null | undefined;
  email: string | undefined;
  role: string | null | undefined;
};

export const updateUser = async ({ id, name, email, role }: UpdateUserOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
    columns: {
      email: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User not found",
    });
  }

  // The admin form resubmits the stored email on every save. Leave it untouched when unchanged
  // so a legacy mixed-case account that has a lowercase twin can still have its name or roles edited.
  const hasEmailChanged = email !== undefined && email !== user.email;

  await db
    .update(users)
    .set({
      name: name ?? undefined,
      email: hasEmailChanged ? email.toLowerCase() : undefined,
      role: role ?? undefined,
    })
    .where(eq(users.id, id));
};
