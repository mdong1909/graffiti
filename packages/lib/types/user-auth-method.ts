import { z } from 'zod';

/**
 * The methods a user can use to sign in to their account.
 */
export const UserAuthMethod = {
  PASSWORD: 'PASSWORD',
  PASSKEY: 'PASSKEY',
  GOOGLE: 'GOOGLE',
  MICROSOFT: 'MICROSOFT',
  OIDC: 'OIDC',
  TEAM_SSO: 'TEAM_SSO',
} as const;

const ZUserAuthMethodSchema = z.nativeEnum(UserAuthMethod);

export type TUserAuthMethod = z.infer<typeof ZUserAuthMethodSchema>;
