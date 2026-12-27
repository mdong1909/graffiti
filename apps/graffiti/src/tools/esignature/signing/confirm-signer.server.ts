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
  estateId: number;
  isCodeRequired: boolean;
  viewer: SigningViewer | undefined;
  confirmationId: string | undefined;

  /** Whether having signed in with a password or passkey a few minutes ago is proof enough. */
  isRecentSignInEnough?: boolean;
};

/**
 * Always check the account under lock. Only a request with a verification code needs
 * additional proof, but validate any proof supplied by an older signing page.
 */
export const confirmSigner = async (
  tx: Tx,
  {
    recipient,
    estateId,
    viewer,
    confirmationId,
    isCodeRequired,
    isRecentSignInEnough = false,
  }: ConfirmSignerOptions,
) => {
  const signer = await lockSigner(tx, {
    recipient,
    estateId,
    viewerId: viewer?.userId,
  });

  if (signer.type !== "ACCOUNT" || !viewer || (!isCodeRequired && !confirmationId)) {
    return {
      userId: signer.type === "ACCOUNT" ? signer.userId : null,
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
