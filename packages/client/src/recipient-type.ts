import {
  DocumentDistributionMethod,
  ReadStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";

type RecipientForType = Pick<Recipient, "role" | "signingStatus" | "readStatus" | "sendStatus">;

export enum RecipientStatusType {
  COMPLETED = "completed",
  OPENED = "opened",
  WAITING = "waiting",
  UNSIGNED = "unsigned",
  REJECTED = "rejected",
}

/**
 * How far someone's avatar shows them. Someone in CC has nothing to sign and is stored as signed, so
 * theirs stays plain rather than look like a signature.
 */
export const getRecipientAvatarStatus = (recipient: RecipientForType) =>
  recipient.role === RecipientRole.CC ? RecipientStatusType.UNSIGNED : getRecipientType(recipient);

export const getRecipientType = (
  recipient: RecipientForType,
  distributionMethod: DocumentDistributionMethod = DocumentDistributionMethod.EMAIL,
) => {
  if (recipient.role === RecipientRole.CC || recipient.signingStatus === SigningStatus.SIGNED) {
    return RecipientStatusType.COMPLETED;
  }

  if (recipient.signingStatus === SigningStatus.REJECTED) {
    return RecipientStatusType.REJECTED;
  }

  if (
    recipient.readStatus === ReadStatus.OPENED &&
    recipient.signingStatus === SigningStatus.NOT_SIGNED
  ) {
    return RecipientStatusType.OPENED;
  }

  if (
    distributionMethod === DocumentDistributionMethod.EMAIL &&
    recipient.sendStatus === SendStatus.SENT &&
    recipient.signingStatus === SigningStatus.NOT_SIGNED
  ) {
    return RecipientStatusType.WAITING;
  }

  return RecipientStatusType.UNSIGNED;
};
