import {
  ReadStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import type { TRecipientLite } from "@graffiti/shared/types/recipient.ts";

export const makeRecipient = (
  recipient: Pick<TRecipientLite, "id"> & Partial<TRecipientLite>,
): TRecipientLite => ({
  envelopeId: "envelope_1",
  email: "",
  name: "",
  role: RecipientRole.SIGNER,
  signingOrder: 1,
  token: `token_${recipient.id}`,
  readStatus: ReadStatus.NOT_OPENED,
  signingStatus: SigningStatus.NOT_SIGNED,
  sendStatus: SendStatus.NOT_SENT,
  documentDeletedAt: null,
  expiresAt: null,
  expirationNotifiedAt: null,
  signedAt: null,
  authOptions: null,
  rejectionReason: null,
  ...recipient,
});
