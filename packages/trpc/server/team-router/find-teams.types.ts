import { TeamMemberRole } from '@graffiti/db/enums';
import { ZFindResultResponse, ZFindSearchParamsSchema } from '@graffiti/lib/types/search-params';
import TeamSchema from '@graffiti/prisma/generated/zod/modelSchema/TeamSchema';
import { z } from 'zod';

export const ZFindTeamsRequestSchema = ZFindSearchParamsSchema.extend({
  organisationId: z.string(),
});

export const ZFindTeamsResponseSchema = ZFindResultResponse.extend({
  data: TeamSchema.pick({
    id: true,
    name: true,
    url: true,
    createdAt: true,
    avatarImageId: true,
    organisationId: true,
  })
    .extend({
      currentTeamRole: z.nativeEnum(TeamMemberRole),
    })
    .array(),
});

export type TFindTeamsResponse = z.infer<typeof ZFindTeamsResponseSchema>;
