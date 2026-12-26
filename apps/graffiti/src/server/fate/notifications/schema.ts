import { z } from "zod";

export const ZReadNotificationsInputSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(500),
});
