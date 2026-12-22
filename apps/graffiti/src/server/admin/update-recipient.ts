import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { eq, max } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { recipients } from "../../../db/schema/index";
import { lockEnvelope } from "../../tools/esignature/documents/lock-envelope.server";
import {
  getLinkAfterEmailChange,
  linkRecipientsToAccounts,
} from "../../tools/esignature/signing/link-recipients.server";

export type UpdateRecipientOptions = {
  id: number;
  name: string | undefined;
  email: string | undefined;
  role: RecipientRole | undefined;
};

export const updateRecipient = async ({ id, name, email, role }: UpdateRecipientOptions) => {
  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.id, id),
    columns: {
      envelopeId: true,
    },
  });

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Recipient not found",
    });
  }

  return await db.transaction(async (tx) => {
    // Locked so a CC turned into a signing role takes an order nobody else is taking.
    await lockEnvelope(tx, recipient.envelopeId);

    const lockedRecipient = await tx.query.recipients.findFirst({
      where: eq(recipients.id, id),
    });

    if (!lockedRecipient) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Recipient not found",
      });
    }

    if (lockedRecipient.signingStatus === SigningStatus.SIGNED) {
      throw new Error("Cannot update a recipient that has already signed.");
    }

    const needsSigningOrder =
      role !== undefined && role !== RecipientRole.CC && lockedRecipient.signingOrder === null;

    const signingOrder = needsSigningOrder
      ? await getNextSigningOrder(tx, lockedRecipient.envelopeId)
      : undefined;

    const [updatedRecipient] = await tx
      .update(recipients)
      .set({
        name,
        email: email?.toLowerCase(),
        userId: email === undefined ? undefined : getLinkAfterEmailChange(lockedRecipient, email),
        role,
        signingOrder,
      })
      .where(eq(recipients.id, id))
      .returning();

    await linkRecipientsToAccounts(tx, eq(recipients.id, id));

    return updatedRecipient;
  });
};

const getNextSigningOrder = async (tx: Tx, envelopeId: string) => {
  const [{ highestOrder }] = await tx
    .select({
      highestOrder: max(recipients.signingOrder),
    })
    .from(recipients)
    .where(eq(recipients.envelopeId, envelopeId));

  return (highestOrder ?? 0) + 1;
};
