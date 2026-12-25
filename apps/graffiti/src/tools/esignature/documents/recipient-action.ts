import {
  DocumentSigningOrder,
  DocumentStatus,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { isSentByEmail } from "@graffiti/shared/utils/document.ts";
import { isRecipientTurnBySigningOrder } from "@graffiti/shared/utils/recipient-groups.ts";
import { isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";

import type { TDocumentPageEnvelope } from "./records";

type RecipientAction = "replace" | "resend" | "copy-link" | "renew-link";

type RecipientActionOptions = {
  envelope: Pick<
    TDocumentPageEnvelope,
    "status" | "documentMeta" | "leftRecipientIds" | "recipients"
  >;
  recipient: TDocumentPageEnvelope["recipients"][number];
  /** The viewer may send the estate's documents. */
  canSend: boolean;
};

/** The one thing a sender can do about someone still to sign, by how the request reached them, or null. */
export const getRecipientAction = ({
  envelope,
  recipient,
  canSend,
}: RecipientActionOptions): RecipientAction | null => {
  if (!canSend) {
    return null;
  }

  if (envelope.leftRecipientIds.includes(recipient.id)) {
    return "replace";
  }

  if (
    envelope.status !== DocumentStatus.PENDING ||
    recipient.signingStatus !== SigningStatus.NOT_SIGNED ||
    recipient.role === RecipientRole.CC
  ) {
    return null;
  }

  if (!isSentByEmail(envelope.documentMeta)) {
    return isRecipientExpired(recipient) ? "renew-link" : "copy-link";
  }

  // Someone whose turn hasn't come has had no email to send again.
  const isTheirTurn =
    envelope.documentMeta.signingOrder === DocumentSigningOrder.PARALLEL ||
    isRecipientTurnBySigningOrder(envelope.recipients, recipient);

  return isTheirTurn ? "resend" : null;
};
