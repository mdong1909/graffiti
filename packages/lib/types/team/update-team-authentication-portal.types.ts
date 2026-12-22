import { TeamMemberRoleSchema } from "@graffiti/db/zod";
import { z } from "zod";

import { domainRegex } from "../../utils/domain-regex";

export const ZUpdateTeamAuthenticationPortalRequestSchema = z.object({
  teamId: z.number(),
  data: z.object({
    defaultTeamRole: TeamMemberRoleSchema,
    enabled: z.boolean(),
    clientId: z.string(),
    clientSecret: z.string().optional(),
    wellKnownUrl: z.union([z.string().url(), z.literal("")]),
    autoProvisionUsers: z.boolean(),
    allowedDomains: z.array(z.string().regex(domainRegex)),
    allowPersonalTeams: z.boolean(),
  }),
});

export type TUpdateTeamAuthenticationPortalRequest = z.infer<
  typeof ZUpdateTeamAuthenticationPortalRequestSchema
>;
