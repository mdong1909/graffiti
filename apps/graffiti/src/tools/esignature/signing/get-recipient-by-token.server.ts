import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { recipients } from "../../../../db/schema/index";

export interface GetRecipientByTokenOptions {
  token: string;
}

export const getRecipientByToken = async ({ token }: GetRecipientByTokenOptions) => {
  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.token, token),
    with: {
      fields: true,
    },
  });

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Recipient not found",
    });
  }

  return recipient;
};
