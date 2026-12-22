import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { users } from "../../../db/schema/index";

export type EnableUserOptions = {
  id: number;
};

export const enableUser = async ({ id }: EnableUserOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
    columns: {
      id: true,
    },
  });

  if (!user) {
    throw new AppError("There was an error enabling the user");
  }

  await db
    .update(users)
    .set({ banned: false, banReason: null, banExpires: null })
    .where(eq(users.id, id));
};
