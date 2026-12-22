import { encryptSecondaryData } from "./encrypt.ts";
import { hashString } from "./hash-string.ts";

export const sign = (data: unknown) => {
  const stringified = JSON.stringify(data);

  const hashed = hashString(stringified);

  const signature = encryptSecondaryData({ data: hashed });

  return signature;
};
