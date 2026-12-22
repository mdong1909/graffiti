import { z } from "zod";

import { ZNameSchema } from "../name.ts";
import { ZTeamUrlSchema } from "./schema.ts";

export const ZUpdateTeamRequestSchema = z.object({
  teamId: z.number(),
  data: z.object({
    name: ZNameSchema.optional(),
    url: ZTeamUrlSchema.optional(),
  }),
});
