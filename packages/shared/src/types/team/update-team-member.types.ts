import { z } from "zod";

import { ZStaffAccessSchema } from "./member-access.ts";

export const ZUpdateTeamMemberRequestSchema = z.object({
  estateId: z.number(),
  memberId: z.string(),
  data: ZStaffAccessSchema,
});

export type TUpdateTeamMemberRequest = z.infer<typeof ZUpdateTeamMemberRequestSchema>;
