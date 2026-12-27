import { z } from "zod";

import { ZNameSchema } from "../name.ts";

export const ZUpdateTeamRequestSchema = z.object({
  estateId: z.number(),
  data: z.object({
    name: ZNameSchema.optional(),
  }),
});
