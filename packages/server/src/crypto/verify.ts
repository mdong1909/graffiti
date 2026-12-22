import { decryptSecondaryData } from "./decrypt.ts";
import { hashString } from "./hash-string.ts";

export const verify = (data: unknown, signature: string) => {
  const stringified = JSON.stringify(data);

  const hashed = hashString(stringified);

  const decrypted = decryptSecondaryData(signature);

  return decrypted === hashed;
};
