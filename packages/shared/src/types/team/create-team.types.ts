import { z } from "zod";

import { ZNameSchema } from "../name.ts";
import { ZTeamUrlSchema } from "./schema.ts";

export const ZCreateTeamRequestSchema = z.object({
  teamName: ZNameSchema,
  teamUrl: ZTeamUrlSchema,
});
