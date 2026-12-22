import { toArrayBuffer } from "@graffiti/shared/bytes.ts";
import { hmac } from "@noble/hashes/hmac";
import { sha256 } from "@noble/hashes/sha256";
import { createTOTPKeyURI } from "oslo/otp";

import { getEncryptionKey } from "../../crypto/constants.ts";

const ISSUER = "Graffiti Email 2FA";

export type GenerateTwoFactorCredentialsFromEmailOptions = {
  envelopeId: string;
  email: string;
};

/**
 * Generate an encrypted token containing a 6-digit 2FA code for email verification.
 *
 * @param options - The options for generating the token
 * @returns Object containing the token and the 6-digit code
 */
export const generateTwoFactorCredentialsFromEmail = ({
  envelopeId,
  email,
}: GenerateTwoFactorCredentialsFromEmailOptions) => {
  const encryptionKey = getEncryptionKey();

  if (!encryptionKey) {
    throw new Error("Missing ENCRYPTION_KEY");
  }

  const identity = `email-2fa|v1|email:${email}|id:${envelopeId}`;

  const secret = toArrayBuffer(hmac(sha256, encryptionKey, identity));

  const uri = createTOTPKeyURI(ISSUER, email, secret);

  return {
    uri,
    secret,
  };
};
