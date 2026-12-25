import { z } from "zod";

import { ZMemberAccessSchema } from "./member-access.ts";

export const ZUpdateTeamMemberRequestSchema = z.object({
  teamId: z.number(),
  memberId: z.string(),
  data: ZMemberAccessSchema,
});

export type TUpdateTeamMemberRequest = z.infer<typeof ZUpdateTeamMemberRequestSchema>;
