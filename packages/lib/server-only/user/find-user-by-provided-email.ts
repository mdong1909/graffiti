import { db } from "@graffiti/db";
import { users } from "@graffiti/db/schema";
import { inArray } from "drizzle-orm";

export type FindUserByProvidedEmailOptions = {
  email: string;
};

/**
 * Emails are stored lowercase, but accounts created through SSO before that was enforced can
 * still hold the casing the provider sent. A row in the provided casing wins over the lowercase
 * row so those accounts keep resolving to themselves instead of to a case-variant duplicate.
 */
export const findUserByProvidedEmail = async ({ email }: FindUserByProvidedEmailOptions) => {
  const matchedUsers = await db.query.users.findMany({
    where: inArray(users.email, [email, email.toLowerCase()]),
  });

  const exact = matchedUsers.find((user) => user.email === email);

  if (exact) {
    return exact;
  }

  return matchedUsers.at(0) ?? null;
};
