import { DocumentSigningOrder, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";
import { isTspEnvelope } from "@graffiti/shared/types/signature-level.ts";
import {
  getRecipientsInActiveSigningStep,
  isRecipientTurnBySigningOrder,
} from "@graffiti/shared/utils/recipient-groups.ts";
import { isCcRecipient } from "@graffiti/shared/utils/recipients.ts";

type SignedInTurn = Pick<Recipient, "id" | "role" | "signingStatus" | "signingOrder">;

type Contract<Signer> = {
  signatureLevel: Parameters<typeof isTspEnvelope>[0]["signatureLevel"];
  documentMeta: {
    signingOrder: DocumentSigningOrder;
  };
  recipients: Array<Signer>;
};

/** The signers of a sent contract who can sign it now. */
export const findWhoseTurn = <Signer extends SignedInTurn>({
  signatureLevel,
  documentMeta,
  recipients,
}: Contract<Signer>): Array<Signer> => {
  if (documentMeta.signingOrder !== DocumentSigningOrder.SEQUENTIAL) {
    return recipients.filter(
      (recipient) =>
        !isCcRecipient(recipient) && recipient.signingStatus === SigningStatus.NOT_SIGNED,
    );
  }

  const strictlySequential = isTspEnvelope({ signatureLevel });

  return getRecipientsInActiveSigningStep(recipients, { strictlySequential }).filter((recipient) =>
    isRecipientTurnBySigningOrder(recipients, recipient, { strictlySequential }),
  );
};
