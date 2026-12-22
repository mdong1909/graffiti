import {
  IdentityConfirmationMethod,
  IdentityConfirmationPurpose,
} from "@graffiti/shared/records/enums.ts";

import type { Tx } from "../../../../db/client";
import { spendConfirmation } from "../../../server/auth/identity-confirmation";
import { lockSigner } from "./signer-account.server";
import type { SigningViewer } from "./signer-account.server";

type ConfirmSignerOptions = {
  recipient: Parameters<typeof lockSigner>[1]["recipient"] & { id: number };
  teamId: number;
  viewer: SigningViewer | undefined;
  confirmationId: string | undefined;
};

/**
 * Decides, in the transaction that signs, who is signing and whether they have proved it. Someone with an account must
 * be signed in to it, still active, and use up a confirmation they made for this recipient at this session. A vendor
 * holds the link and needs nothing more.
 */
export const confirmSigner = async (
  tx: Tx,
  { recipient, teamId, viewer, confirmationId }: ConfirmSignerOptions,
) => {
  const signer = await lockSigner(tx, {
    recipient,
    teamId,
    viewerId: viewer?.userId,
  });

  if (signer.type !== "ACCOUNT" || !viewer) {
    return {
      userId: null,
      confirmedWith: undefined,
    };
  }

  const confirmedWith = await spendConfirmation(tx, {
    subject: {
      purpose: IdentityConfirmationPurpose.SIGN,
      userId: signer.userId,
      sessionId: viewer.sessionId,
      recipientId: recipient.id,
    },
    confirmationId,
  });

  if (confirmedWith === IdentityConfirmationMethod.EMAIL_CODE) {
    throw new Error("An emailed code cannot confirm a signature");
  }

  return {
    userId: signer.userId,
    confirmedWith,
  };
};
