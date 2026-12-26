import {
  IdentityConfirmationMethod,
  IdentityConfirmationPurpose,
} from "@graffiti/shared/records/enums.ts";

import type { Tx } from "../../../../db/client";
import { findRecentSignIn, spendConfirmation } from "../../../server/auth/identity-confirmation";
import { lockSigner } from "./signer-account.server";
import type { SigningViewer } from "./signer-account.server";

type ConfirmSignerOptions = {
  recipient: Parameters<typeof lockSigner>[1]["recipient"] & { id: number };
  teamId: number;
  viewer: SigningViewer | undefined;
  confirmationId: string | undefined;

  /** Whether having signed in with a password or passkey a few minutes ago is proof enough. */
  isRecentSignInEnough?: boolean;
};

/**
 * Decides, in the transaction that signs, who is signing and whether they have proved it. Someone with an account must
 * be signed in to it, still active, and use up a confirmation they made for this recipient at this session, or have just
 * signed in to it where that is enough. A vendor holds the link and needs nothing more.
 */
export const confirmSigner = async (
  tx: Tx,
  { recipient, teamId, viewer, confirmationId, isRecentSignInEnough = false }: ConfirmSignerOptions,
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
      confirmedAtSignIn: undefined,
    };
  }

  const recentSignIn =
    isRecentSignInEnough && !confirmationId ? await findRecentSignIn(tx, viewer) : null;

  if (recentSignIn) {
    return {
      userId: signer.userId,
      confirmedWith: assertSigningMethod(recentSignIn.method),
      confirmedAtSignIn: true as const,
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

  return {
    userId: signer.userId,
    confirmedWith: assertSigningMethod(confirmedWith),
    confirmedAtSignIn: undefined,
  };
};

const assertSigningMethod = (method: IdentityConfirmationMethod) => {
  if (method === IdentityConfirmationMethod.EMAIL_CODE) {
    throw new Error("An emailed code cannot confirm a signature");
  }

  return method;
};
