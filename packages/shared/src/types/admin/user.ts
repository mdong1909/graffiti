import { z } from "zod";

import { zEmail } from "../../utils/zod.ts";
import { ZNameSchema } from "../name.ts";

export const ZCreateUserRequestSchema = z.object({
  email: z.string().email().min(1),
  name: ZNameSchema,
});

export const ZUpdateUserRequestSchema = z.object({
  id: z.number().min(1),
  name: ZNameSchema.nullish(),
  email: zEmail().optional(),
  role: z.enum(["admin", "user"]).optional(),
});
