import { z } from "zod";

import { ZNameSchema } from "../name.ts";
import { ZPasswordSchema } from "./password.ts";

export const ZRegisterFromInviteSchema = z.object({
  name: ZNameSchema,
  password: ZPasswordSchema,
});

export type TRegisterFromInvite = z.infer<typeof ZRegisterFromInviteSchema>;
