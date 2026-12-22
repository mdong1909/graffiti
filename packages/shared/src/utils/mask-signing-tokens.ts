/**
 * Blanks the tokens a viewer may not have. Whoever holds a recipient's token can open that person's signing page and
 * sign as them, so only someone who may send the document gets them all; anyone else gets their own.
 */
export const maskSigningTokens = <Recipient extends { email: string; token: string }>(
  recipients: Array<Recipient>,
  { userEmail, canSend }: { userEmail: string; canSend: boolean },
): Array<Recipient> =>
  recipients.map((recipient) => ({
    ...recipient,
    token:
      canSend || recipient.email.toLowerCase() === userEmail.toLowerCase() ? recipient.token : "",
  }));
