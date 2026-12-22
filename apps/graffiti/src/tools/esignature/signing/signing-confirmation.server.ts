import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { IdentityConfirmationPurpose } from "@graffiti/shared/records/enums.ts";

import type { ConfirmationSubject } from "../../../server/auth/identity-confirmation";
import type { Signer, SigningViewer } from "./signer-account.server";

/**
 * Whose confirmation the request is about: the signer's own, at this session and for this recipient alone. The route
 * has checked that the viewer is the signer. A vendor signs by link and has nothing to confirm with.
 */
export const getSigningSubject = (
  recipient: { recipientId: number; signer: Signer } | null,
  viewer: SigningViewer | undefined,
): ConfirmationSubject => {
  if (recipient?.signer.type !== "ACCOUNT" || recipient.signer.userId !== viewer?.userId) {
    throw new AppError("CONFIRMATION_NOT_NEEDED", {
      message: "This document is signed with its link alone",
      statusCode: 400,
    });
  }

  return {
    purpose: IdentityConfirmationPurpose.SIGN,
    userId: viewer.userId,
    sessionId: viewer.sessionId,
    recipientId: recipient.recipientId,
  };
};
