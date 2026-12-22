import { z } from "zod";

import { zEmail } from "../../utils/zod.ts";
import { ZNameSchema } from "../name.ts";

export { ZTeamUrlSchema } from "../team-url.ts";

export const ZCreateTeamEmailVerificationMutationSchema = z.object({
  teamId: z.number(),
  name: ZNameSchema,
  email: zEmail().trim().toLowerCase().min(1, "Please enter a valid email."),
});

export const ZDeleteTeamEmailMutationSchema = z.object({
  teamId: z.number(),
});

export const ZDeleteTeamEmailVerificationMutationSchema = z.object({
  teamId: z.number(),
});

export const ZUpdateTeamEmailMutationSchema = z.object({
  teamId: z.number(),
  data: z.object({
    name: ZNameSchema,
  }),
});

export const ZResendTeamEmailVerificationMutationSchema = z.object({
  teamId: z.number(),
});
