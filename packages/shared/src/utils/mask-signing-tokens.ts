import { isAccountRecipient } from "./recipients.ts";

/**
 * Blanks the tokens a viewer may not have. Whoever holds a recipient's token can open that person's signing page and
 * sign as them, so only someone who may send the document gets them all; anyone else gets their own.
 */
export const maskSigningTokens = <
  Recipient extends { userId: number | null; email: string; token: string },
>(
  recipients: Array<Recipient>,
  { userId, userEmail, canSend }: { userId: number; userEmail: string; canSend: boolean },
): Array<Recipient> =>
  recipients.map((recipient) => ({
    ...recipient,
    token: canSend || isAccountRecipient(recipient, userId, userEmail) ? recipient.token : "",
  }));
