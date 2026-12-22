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

export const getExtraRecipientsType = (extraRecipients: Array<RecipientForType>) => {
  const types = new Set(extraRecipients.map((r) => getRecipientType(r)));

  if (types.has(RecipientStatusType.UNSIGNED)) {
    return RecipientStatusType.UNSIGNED;
  }

  if (types.has(RecipientStatusType.OPENED)) {
    return RecipientStatusType.OPENED;
  }

  if (types.has(RecipientStatusType.WAITING)) {
    return RecipientStatusType.WAITING;
  }

  return RecipientStatusType.COMPLETED;
};
