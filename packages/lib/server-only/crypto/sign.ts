import { encryptSecondaryData } from './encrypt';
import { hashString } from './hash-string';

export const sign = (data: unknown) => {
  const stringified = JSON.stringify(data);

  const hashed = hashString(stringified);

  const signature = encryptSecondaryData({ data: hashed });

  return signature;
};
