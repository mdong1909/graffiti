import { z } from "zod";

import type { MemberAccess } from "../../constants/permissions.ts";
import { TeamMemberRole } from "../../records/enums.ts";

export const ZMemberAccessSchema = z.object({
  role: z.nativeEnum(TeamMemberRole),
  isAdmin: z.boolean(),
}) satisfies z.ZodType<MemberAccess>;
