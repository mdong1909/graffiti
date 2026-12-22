import { z } from "zod";

import { zEmail } from "../../utils/zod.ts";

export const ZAdminUpdateRecipientSchema = z.object({
  id: z.number().min(1),
  name: z.string().optional(),
  email: zEmail().optional(),
  role: z.enum(["CC", "SIGNER", "VIEWER", "APPROVER", "ASSISTANT"]).optional(),
});

export const ZAdminDeleteRecipientSchema = z.object({
  id: z.number().min(1),
  reason: z.string().trim().min(1).max(500),
});
