import { z } from "zod";

import { ZNameSchema } from "../name.ts";
import { ZPhoneNumberSchema } from "../phone-number.ts";
import { ZPasswordSchema } from "./password.ts";

export const ZRegisterFromInviteSchema = z.object({
  name: ZNameSchema,
  whatsappNumber: ZPhoneNumberSchema,
  password: ZPasswordSchema,
});

export type TRegisterFromInvite = z.infer<typeof ZRegisterFromInviteSchema>;
