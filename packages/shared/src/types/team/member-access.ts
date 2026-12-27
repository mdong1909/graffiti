import { z } from "zod";

import type { MemberAccess } from "../../constants/permissions.ts";
import { EstateMemberRole } from "../../records/enums.ts";

export const ZMemberAccessSchema = z.object({
  role: z.nativeEnum(EstateMemberRole),
  isAdmin: z.boolean(),
}) satisfies z.ZodType<MemberAccess>;
