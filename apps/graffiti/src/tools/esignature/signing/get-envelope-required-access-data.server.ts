import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { and, eq, inArray, ne } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, recipients, users } from "../../../../db/schema/index";

export const getEnvelopeRequiredAccessData = async ({ token }: { token: string }) => {
  const envelope = await db.query.envelopes.findFirst({
    where: and(
      eq(envelopes.type, EnvelopeType.DOCUMENT),
      ne(envelopes.status, DocumentStatus.DRAFT),
      inArray(
        envelopes.id,
        db
          .select({ envelopeId: recipients.envelopeId })
          .from(recipients)
          .where(eq(recipients.token, token)),
      ),
    ),
    with: {
      recipients: {
        where: eq(recipients.token, token),
      },
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope not found",
    });
  }

  const recipient = envelope.recipients.find((r) => r.token === token);

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Recipient not found",
    });
  }

  const recipientUserAccount = await db.query.users.findFirst({
    where: eq(users.email, recipient.email.toLowerCase()),
    columns: {
      id: true,
    },
  });

  return {
    recipientEmail: recipient.email,
    recipientHasAccount: Boolean(recipientUserAccount),
  } as const;
};
