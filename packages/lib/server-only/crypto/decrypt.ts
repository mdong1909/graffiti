import { getSecondaryEncryptionKey } from '@graffiti/lib/constants/crypto';
import { ZEncryptedDataSchema } from '@graffiti/lib/server-only/crypto/encrypt';
import { symmetricDecrypt } from '@graffiti/lib/universal/crypto';

/**
 * Decrypt the passed in data. This uses the secondary encrypt key for miscellaneous data.
 *
 * @param encryptedData The data encrypted with the `encryptSecondaryData` function.
 * @returns The decrypted value, or `null` if the data is invalid or expired.
 */
export const decryptSecondaryData = (encryptedData: string): string | null => {
  const key = getSecondaryEncryptionKey();

  if (!key) {
    throw new Error('Missing encryption key');
  }

  try {
    const decryptedBufferValue = symmetricDecrypt({
      key,
      data: encryptedData,
    });

    const decryptedValue = Buffer.from(decryptedBufferValue).toString('utf8');
    const result = ZEncryptedDataSchema.safeParse(JSON.parse(decryptedValue));

    if (!result.success) {
      return null;
    }

    if (result.data.expiresAt !== undefined && result.data.expiresAt < Date.now()) {
      return null;
    }

    return result.data.data;
  } catch {
    return null;
  }
};
