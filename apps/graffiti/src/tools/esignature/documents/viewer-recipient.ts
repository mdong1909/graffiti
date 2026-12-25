import { DocumentStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { findRecipientByEmail, isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";

import type { TDocumentPageEnvelope } from "./records";

type Recipient = Pick<
  TDocumentPageEnvelope["recipients"][number],
  "email" | "signingStatus" | "expiresAt"
>;

type FindViewerRecipientOptions<T extends Recipient> = {
  status: DocumentStatus;
  recipients: Array<T>;
  userEmail: string;
  /** The estate's own email, for someone who may sign for it. */
  teamEmail?: string;
};

/** Which of a document's recipients the viewer is, if any, and whether they can sign or view it as them now. */
export const findViewerRecipient = <T extends Recipient>({
  status,
  recipients,
  ...emails
}: FindViewerRecipientOptions<T>) => {
  // Someone can be asked in their own name and in the team's, so a place still to be signed comes first.
  const recipient =
    findRecipientByEmail({
      recipients: recipients.filter(
        (each) => each.signingStatus === SigningStatus.NOT_SIGNED && !isRecipientExpired(each),
      ),
      ...emails,
    }) ?? findRecipientByEmail({ recipients, ...emails });

  return {
    recipient,
    canOpenLink:
      recipient !== undefined &&
      status === DocumentStatus.PENDING &&
      recipient.signingStatus !== SigningStatus.SIGNED &&
      !isRecipientExpired(recipient),
  };
};
