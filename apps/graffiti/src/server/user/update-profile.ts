import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { UserSecurityAuditLogType } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { userSecurityAuditLogs, users } from "../../../db/schema/index";

export type UpdateProfileOptions = {
  userId: number;
  /** Left as it is when undefined. */
  name?: string;
  /** Left as it is when undefined. */
  signature?: string;
  /** Left as it is when undefined. */
  whatsappNumber?: string;
  requestMetadata?: ApiRequestMetadata;
};

/** Changes what's given of the person's name, signature and WhatsApp number, and gives the name they have now. */
export const updateProfile = async ({
  userId,
  name,
  signature,
  whatsappNumber,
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

  return await db.transaction(async (tx) => {
    await tx.insert(userSecurityAuditLogs).values({
      userId,
      type: UserSecurityAuditLogType.ACCOUNT_PROFILE_UPDATE,
      userAgent: requestMetadata?.requestMetadata.userAgent,
      ipAddress: requestMetadata?.requestMetadata.ipAddress,
    });

    const [updated] = await tx
      .update(users)
      .set({
        name,
        signature,
        whatsappNumber,
      })
      .where(eq(users.id, userId))
      .returning({
        name: users.name,
      });

    return updated;
  });
};
