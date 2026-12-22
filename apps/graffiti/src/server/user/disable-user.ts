import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { sessions, users, webhooks } from "../../../db/schema/index";

export type DisableUserOptions = {
  id: number;
};

export const disableUser = async ({ id }: DisableUserOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
    columns: {
      id: true,
    },
  });

  if (!user) {
    throw new AppError("There was an error disabling the user");
  }

  try {
    await db.transaction(async (tx) => {
      await tx.update(users).set({ banned: true }).where(eq(users.id, id));

      await tx.update(webhooks).set({ enabled: false }).where(eq(webhooks.userId, id));

      await tx.delete(sessions).where(eq(sessions.userId, id));
    });
  } catch (error) {
    logger.error({ err: error }, "Error disabling user");
    throw error;
  }
};
