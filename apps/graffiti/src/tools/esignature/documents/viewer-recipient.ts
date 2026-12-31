import { DocumentStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { findAccountRecipient, isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";

import type { TDocumentPageEnvelope } from "./records";

type Recipient = Pick<
  TDocumentPageEnvelope["recipients"][number],
  "userId" | "email" | "signingStatus" | "expiresAt"
>;

type FindViewerRecipientOptions<T extends Recipient> = {
  status: DocumentStatus;
  recipients: Array<T>;
  userId: number;
  userEmail: string;
};

/** Which of a document's recipients the viewer is, if any, and whether they can sign or view it as them now. */
export const findViewerRecipient = <T extends Recipient>({
  status,
  recipients,
  ...viewer
}: FindViewerRecipientOptions<T>) => {
  // Someone can be asked more than once, so a place still to be signed comes first.
  const recipient =
    findAccountRecipient({
      recipients: recipients.filter(
        (each) => each.signingStatus === SigningStatus.NOT_SIGNED && !isRecipientExpired(each),
      ),
      ...viewer,
    }) ?? findAccountRecipient({ recipients, ...viewer });

  return {
    recipient,
    canOpenLink:
      recipient !== undefined &&
      status === DocumentStatus.PENDING &&
      recipient.signingStatus !== SigningStatus.SIGNED &&
      !isRecipientExpired(recipient),
  };
};
