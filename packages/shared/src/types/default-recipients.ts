import { z } from "zod";

import { RecipientRole } from "../records/enums.ts";
import { zEmail } from "../utils/zod.ts";

const ZDefaultRecipientSchema = z.object({
  email: zEmail(),
  name: z.string(),
  role: z.nativeEnum(RecipientRole),
});

export type TDefaultRecipient = z.infer<typeof ZDefaultRecipientSchema>;

export const ZDefaultRecipientsSchema = z.array(ZDefaultRecipientSchema);

export type TDefaultRecipients = z.infer<typeof ZDefaultRecipientsSchema>;
