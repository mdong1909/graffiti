import { Role } from '@graffiti/db/enums';
import { ZFindResultResponse, ZFindSearchParamsSchema } from '@graffiti/lib/types/search-params';
import UserSchema from '@graffiti/prisma/generated/zod/modelSchema/UserSchema';
import { z } from 'zod';

export const ZFindUsersRequestSchema = ZFindSearchParamsSchema.extend({
  role: z.literal(Role.ADMIN).optional(),
});

export const ZFindUsersResponseSchema = ZFindResultResponse.extend({
  data: UserSchema.pick({
    id: true,
    name: true,
    email: true,
    roles: true,
  })
    .extend({
      documentCount: z.number(),
    })
    .array(),
});

export type TFindUsersRequest = z.infer<typeof ZFindUsersRequestSchema>;
export type TFindUsersResponse = z.infer<typeof ZFindUsersResponseSchema>;
