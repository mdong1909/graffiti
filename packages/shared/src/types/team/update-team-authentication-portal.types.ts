import { z } from "zod";

import { TeamMemberRoleSchema } from "../../records/rows.ts";
import { domainRegex } from "../../utils/domain-regex.ts";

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
