import { z } from "zod";

import { zEmail } from "../../utils/zod.ts";
import { ZNameSchema } from "../name.ts";

export const ZCreateTeamEmailVerificationMutationSchema = z.object({
  estateId: z.number(),
  name: ZNameSchema,
  email: zEmail().trim().toLowerCase().min(1, "Please enter a valid email."),
});

export const ZDeleteTeamEmailMutationSchema = z.object({
  estateId: z.number(),
});

export const ZDeleteTeamEmailVerificationMutationSchema = z.object({
  estateId: z.number(),
});

export const ZUpdateTeamEmailMutationSchema = z.object({
  estateId: z.number(),
  data: z.object({
    name: ZNameSchema,
  }),
});

export const ZResendTeamEmailVerificationMutationSchema = z.object({
  estateId: z.number(),
});
