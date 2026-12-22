import { db } from "@graffiti/db";
import { users } from "@graffiti/db/schema";
import { AppError } from "@graffiti/lib/errors/app-error";
import { eq } from "drizzle-orm";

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
