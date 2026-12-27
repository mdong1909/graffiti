import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { findAccountRecipient } from "@graffiti/shared/utils/recipients.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { recipients, users } from "../../../../db/schema/index";
import { deleteDraftDocument } from "./delete-draft-document.server";
import { getEnvelopeWhere, unsafeBuildEnvelopeIdCondition } from "./get-envelope-by-id.server";

export type DeleteDocumentOptions = {
  id: EnvelopeIdOptions;
  userId: number;
  estateId: number;
};

/**
 * Deletes a draft for whoever may send it. Someone who was only asked to sign hides their own copy instead.
 */
export const deleteDocument = async ({ id, userId, estateId }: DeleteDocumentOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User not found",
    });
  }

  // Note: This is an unsafe request. It is used purely to resolve the recipient
  // self-hide path below. The authoritative delete authorization is performed
  // by `getEnvelopeWhere`.
  const envelope = await db.query.envelopes.findFirst({
    where: unsafeBuildEnvelopeIdCondition(id),
    with: {
      recipients: true,
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document not found",
    });
  }

  // Anyone else who was asked to sign may only hide their own copy.
  const hasDeleteAccess = await getEnvelopeWhere({
    id,
    userId,
    estateId,
    permission: "esignature.send",
  })
    .then(({ envelopeWhere }) =>
      db.query.envelopes.findFirst({
        where: envelopeWhere,
        columns: { id: true },
      }),
    )
    .then(Boolean)
    .catch(() => false);

  const userRecipient = findAccountRecipient({
    recipients: envelope.recipients,
    userId: user.id,
    userEmail: user.email,
  });

  if (!hasDeleteAccess && !userRecipient) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not allowed",
    });
  }

  if (hasDeleteAccess) {
    await deleteDraftDocument(envelope.id);

    return envelope;
  }

  if (userRecipient?.documentDeletedAt === null) {
    await db
      .update(recipients)
      .set({
        documentDeletedAt: new Date(),
      })
      .where(eq(recipients.id, userRecipient.id))
      .catch(() => {
        // Do nothing.
      });
  }

  return envelope;
};
