import { eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { users } from "../../../db/schema/index";

/** Someone with an account, as `notify` takes who did it. */
export const findActor = async (tx: Tx, userId: number) => {
  const [user] = await tx
    .select({
      name: users.name,
      email: users.email,
    })
    .from(users)
    .where(eq(users.id, userId));

  return {
    id: userId,
    name: user.name || user.email,
  };
};
