import { z } from "zod";

import type { MemberAccess } from "../../constants/permissions.ts";
import { STAFF_ROLES } from "../../constants/permissions.ts";
import { EstateMemberRole } from "../../records/enums.ts";

export const ZMemberAccessSchema = z.object({
  role: z.nativeEnum(EstateMemberRole),
  isAdmin: z.boolean(),
}) satisfies z.ZodType<MemberAccess>;

/** What an admin can make someone. A contractor's access comes with a vendor, so it isn't set this way. */
export const ZStaffAccessSchema = ZMemberAccessSchema.extend({
  role: z.enum(STAFF_ROLES),
}) satisfies z.ZodType<MemberAccess>;
