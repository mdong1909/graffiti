import { UserSchema } from '@graffiti/db/zod';
import { ZFindResultResponse, ZFindSearchParamsSchema } from '@graffiti/lib/types/search-params';
import { ADMIN_ROLE } from '@graffiti/lib/utils/is-admin';
import { z } from 'zod';

export const ZFindUsersRequestSchema = ZFindSearchParamsSchema.extend({
  role: z.literal(ADMIN_ROLE).optional(),
});

export const ZFindUsersResponseSchema = ZFindResultResponse.extend({
  data: UserSchema.pick({
    id: true,
    name: true,
    email: true,
    role: true,
  })
    .extend({
      documentCount: z.number(),
    })
    .array(),
});
