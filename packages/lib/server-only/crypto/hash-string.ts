import crypto from 'node:crypto';

export const hashString = (input: string) => {
  return crypto.createHash('sha512').update(input).digest('hex');
};
