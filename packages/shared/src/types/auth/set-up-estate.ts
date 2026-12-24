import { z } from "zod";

import { zEmail } from "../../utils/zod.ts";
import { ZNameSchema } from "../name.ts";
import { ZPasswordSchema } from "./password.ts";

export const ZSetUpEstateSchema = z.object({
  setupKey: z.string().trim().min(1, { message: "Enter the setup key." }).max(500),
  estateName: ZNameSchema,
  name: ZNameSchema,
  email: zEmail().trim().toLowerCase(),
  password: ZPasswordSchema,
});

export type TSetUpEstate = z.infer<typeof ZSetUpEstateSchema>;
