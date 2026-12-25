import { FieldType, RecipientRole } from "../records/enums.ts";

type RequestRecipient = {
  id: number | string;
  name: string;
  email: string;
  role: RecipientRole;
};

type RequestField = {
  recipientId: number | string;
  type: FieldType;
};

/** What a recipient is called: their name, else their email, else their place in the list. */
export const getRecipientLabel = <T extends Pick<RequestRecipient, "name" | "email">>(
  recipient: T,
  recipients: ReadonlyArray<T>,
) => recipient.name || recipient.email || `Signer ${recipients.indexOf(recipient) + 1}`;

/** What stops a document being sent for signatures, as a line to show, or null when it's ready. */
export const describeMissingForSigning = (
  recipients: ReadonlyArray<RequestRecipient>,
  fields: ReadonlyArray<RequestField>,
) => {
  const signers = recipients.filter(({ role }) => role === RecipientRole.SIGNER);

  if (signers.length === 0) {
    return "Add someone who signs";
  }

  const withoutEmail = recipients.filter(({ email }) => !email);

  if (withoutEmail.length > 0) {
    return `Add an email for ${joinLabels(withoutEmail, recipients)}`;
  }

  const withoutSignature = signers.filter(
    ({ id }) =>
      !fields.some(({ recipientId, type }) => recipientId === id && type === FieldType.SIGNATURE),
  );

  if (withoutSignature.length > 0) {
    return `Add a signature field for ${joinLabels(withoutSignature, recipients)}`;
  }

  return null;
};

const joinLabels = (some: ReadonlyArray<RequestRecipient>, all: ReadonlyArray<RequestRecipient>) =>
  new Intl.ListFormat("en-US").format(some.map((recipient) => getRecipientLabel(recipient, all)));
