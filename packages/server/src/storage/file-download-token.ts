import { ONE_MINUTE } from "@graffiti/shared/constants/time.ts";
import { z } from "zod";

import { decryptSecondaryData } from "../crypto/decrypt.ts";
import { encryptSecondaryData } from "../crypto/encrypt.ts";

export const FILE_DOWNLOAD_TOKEN_TTL_MS = 5 * ONE_MINUTE;

const ZFileDownloadTokenPayloadSchema = z.object({
  key: z.string().min(1),
  isInline: z.boolean(),
});

type CreateFileDownloadTokenOptions = {
  key: string;

  /**
   * Lets the browser display the file instead of saving it. Only PDFs may be served this way.
   */
  isInline?: boolean;

  now: number;
};

/**
 * The key is inside the token and the token is authenticated, so a link for one file cannot be
 * turned into a link for another.
 */
export const createFileDownloadToken = ({
  key,
  isInline = false,
  now,
}: CreateFileDownloadTokenOptions) => {
  return encryptSecondaryData({
    data: JSON.stringify({ key, isInline }),
    expiresAt: now + FILE_DOWNLOAD_TOKEN_TTL_MS,
  });
};

type VerifyFileDownloadTokenOptions = {
  token: string;

  /**
   * When set, a token issued for any other key is rejected.
   */
  expectedKey?: string;
};

/**
 * Returns `null` for a token that is expired, was altered, or was issued for a different key.
 *
 * Expiry is checked against the real clock inside `decryptSecondaryData`.
 */
export const verifyFileDownloadToken = ({ token, expectedKey }: VerifyFileDownloadTokenOptions) => {
  const decrypted = decryptSecondaryData(token);

  if (decrypted === null) {
    return null;
  }

  let parsedJson: unknown;

  try {
    parsedJson = JSON.parse(decrypted);
  } catch {
    return null;
  }

  const payload = ZFileDownloadTokenPayloadSchema.safeParse(parsedJson);

  if (!payload.success) {
    return null;
  }

  if (expectedKey !== undefined && payload.data.key !== expectedKey) {
    return null;
  }

  return payload.data;
};
