import { z } from "zod";

import { TeamEmailSchema, TeamSchema } from "../../records/rows.ts";
import { ZMemberAccessSchema } from "./member-access.ts";

/**
 * The team a person works in, as the session holds it in the browser.
 */
export const ZTeamSessionSchema = TeamSchema.pick({
  id: true,
  name: true,
  createdAt: true,
  updatedAt: true,
  avatarImageId: true,
  ownerUserId: true,
}).extend({
  /** What the person is in it. */
  access: ZMemberAccessSchema,
  teamEmail: TeamEmailSchema.pick({
    email: true,
  }).nullable(),
  /** The estate's map has been added, which opens the Map tool. */
  hasMap: z.boolean(),
});

export type TeamSession = z.infer<typeof ZTeamSessionSchema>;
