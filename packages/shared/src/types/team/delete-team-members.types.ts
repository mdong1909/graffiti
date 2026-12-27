import { z } from "zod";

const ZDeleteTeamMembersRequestSchema = z.object({
  estateId: z.number().describe("The ID of the team to remove the members from."),
  memberIds: z.array(z.string()).min(1).describe("The IDs of the members to remove from the team."),
});

export type TDeleteTeamMembersRequest = z.infer<typeof ZDeleteTeamMembersRequestSchema>;
