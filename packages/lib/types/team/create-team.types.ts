import { ZNameSchema } from "@graffiti/lib/types/name";
import { z } from "zod";

import { ZTeamUrlSchema } from "./schema";

export const ZCreateTeamRequestSchema = z.object({
  teamName: ZNameSchema,
  teamUrl: ZTeamUrlSchema,
});
