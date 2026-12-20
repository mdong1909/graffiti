import { Role } from '@graffiti/db/enums';
import { UserSchema } from '@graffiti/db/zod';
import { ZFindResultResponse, ZFindSearchParamsSchema } from '@graffiti/lib/types/search-params';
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
