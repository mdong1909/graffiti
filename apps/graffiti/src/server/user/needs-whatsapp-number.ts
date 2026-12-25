import { and, eq, isNull, notExists } from "drizzle-orm";

import { db } from "../../../db/client";
import { accounts, users } from "../../../db/schema/index";

/**
 * Whether someone still has to give their WhatsApp number. The form for an account with a password asks for it, so this
 * is for people who joined through a provider and skipped that form.
 */
export const needsWhatsappNumber = async (userId: number) => {
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.id, userId),
        isNull(users.whatsappNumber),
        notExists(
          db
            .select({ id: accounts.id })
            .from(accounts)
            .where(and(eq(accounts.userId, users.id), eq(accounts.providerId, "credential"))),
        ),
      ),
    );

  return user !== undefined;
};
