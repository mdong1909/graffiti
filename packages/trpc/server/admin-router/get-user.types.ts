import { UserSchema } from '@graffiti/db/zod';
import { z } from 'zod';

export const ZGetUserRequestSchema = z.object({
  id: z.number().min(1),
});

export const ZGetUserResponseSchema = UserSchema.pick({
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  role: true,
  banned: true,
  twoFactorEnabled: true,
  signature: true,
});

export type TGetUserResponse = z.infer<typeof ZGetUserResponseSchema>;
