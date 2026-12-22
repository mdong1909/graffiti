import { z } from "zod";

import { ZNameSchema } from "../name.ts";

export const ZUpdateUserRequestSchema = z.object({
  id: z.number().min(1),
  name: ZNameSchema.nullish(),
});
