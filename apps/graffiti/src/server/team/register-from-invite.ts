import { hashPassword } from "@graffiti/server/auth/password-hash.ts";
import { isDisposableEmail } from "@graffiti/server/email/is-disposable-email.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { isUniqueViolation } from "../../../db/errors";
import { accounts, estateMemberInvites, users } from "../../../db/schema/index";
import { jobs } from "../jobs/client";
import { getEmailBlocklistDomains } from "../site-settings/get-email-blocklist-domains";
import { notifyMemberJoined } from "./notify-member-joined";
import { isPendingInvite, takeUpInvite } from "./pending-invite";

type RegisterFromInviteOptions = {
  token: string;
  name: string;
  password: string;
  whatsappNumber: string;
};

/**
 * Creates the account an invite is for and makes it a member, both or neither. The token was mailed to the invited
 * address, so holding it proves the address, and the account's email comes from the invite alone.
 */
export const registerFromInvite = async ({
  token,
  name,
  password,
  whatsappNumber,
}: RegisterFromInviteOptions) => {
  // Hashing is slow on purpose, so it happens before the invite is locked.
  const passwordHash = hashPassword(password);

  // Read before the transaction, which would otherwise hold a connection while this waits for another.
  const blockedDomains = await getEmailBlocklistDomains();

  const { user, estateId } = await db
    .transaction(async (tx) => {
      const [invite] = await tx
        .select()
        .from(estateMemberInvites)
        .where(and(eq(estateMemberInvites.token, token), isPendingInvite()))
        .for("update");

      if (!invite) {
        throw new AppError(AppErrorCode.NOT_FOUND, {
          message: "Invite not found, used or expired",
        });
      }

      const email = invite.email.toLowerCase();

      const [existingUser] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(sql`lower(${users.email})`, email))
        .limit(1);

      if (existingUser) {
        throw new AppError(AppErrorCode.ALREADY_EXISTS, {
          message: "User with this email already exists",
        });
      }

      if (isDisposableEmail(email, blockedDomains)) {
        throw new AppError("SIGNUP_DISPOSABLE_EMAIL", {
          message: "Disposable email addresses are not accepted",
        });
      }

      const now = new Date();

      const [createdUser] = await tx
        .insert(users)
        .values({
          name,
          email,
          emailVerified: true,
          role: "user",
          whatsappNumber,
          createdAt: now,
          updatedAt: now,
        })
        .returning({
          id: users.id,
          email: users.email,
        });

      await tx.insert(accounts).values({
        accountId: String(createdUser.id),
        providerId: "credential",
        userId: createdUser.id,
        password: passwordHash,
        createdAt: now,
        updatedAt: now,
      });

      await takeUpInvite(tx, {
        invite,
        userId: createdUser.id,
      });

      return {
        user: createdUser,
        estateId: invite.estateId,
      };
    })
    .catch((error: unknown) => {
      if (isUniqueViolation(error)) {
        throw new AppError(AppErrorCode.ALREADY_EXISTS, {
          message: "User with this email already exists",
        });
      }

      throw error;
    });

  await notifyMemberJoined({
    estateId,
    memberUserId: user.id,
    jobs,
  });

  return user;
};
