import { db } from "@graffiti/db";
import { UserSecurityAuditLogType } from "@graffiti/db/enums";
import { userSecurityAuditLogs, users } from "@graffiti/db/schema";
import { eq } from "drizzle-orm";

import { AppError, AppErrorCode } from "../../errors/app-error";
import type { ApiRequestMetadata } from "../../universal/extract-request-metadata";

export type UpdateProfileOptions = {
  userId: number;
  name: string;
  signature: string;
  requestMetadata?: ApiRequestMetadata;
};

export const updateProfile = async ({
  userId,
  name,
  signature,
  requestMetadata,
}: UpdateProfileOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      id: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  await db.transaction(async (tx) => {
    await tx.insert(userSecurityAuditLogs).values({
      userId,
      type: UserSecurityAuditLogType.ACCOUNT_PROFILE_UPDATE,
      userAgent: requestMetadata?.requestMetadata.userAgent,
      ipAddress: requestMetadata?.requestMetadata.ipAddress,
    });

    await tx
      .update(users)
      .set({
        name,
        signature,
      })
      .where(eq(users.id, userId));
  });
};
