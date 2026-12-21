import { decryptSecondaryData } from './decrypt';
import { hashString } from './hash-string';

export const verify = (data: unknown, signature: string) => {
  const stringified = JSON.stringify(data);

  const hashed = hashString(stringified);

  const decrypted = decryptSecondaryData(signature);

  return decrypted === hashed;
};
