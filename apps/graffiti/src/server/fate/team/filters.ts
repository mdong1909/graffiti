import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { z } from "zod";

const ZPageSchema = z.number().int().min(1).optional();
const ZPerPageSchema = z.number().int().min(1).max(100).optional();
const ZQuerySchema = z
  .string()
  .max(200)
  .optional()
  .transform((query) => query || undefined);

export const ZTeamMembersFiltersSchema = z.object({
  teamId: z.number().int(),
  query: ZQuerySchema,
  page: ZPageSchema,
  perPage: ZPerPageSchema,
});

export const ZTeamMemberInvitesFiltersSchema = z.object({
  teamId: z.number().int(),
  status: z.nativeEnum(TeamMemberInviteStatus).optional(),
  query: ZQuerySchema,
  page: ZPageSchema,
  perPage: ZPerPageSchema,
});

/**
 * The invites sent to the viewer's own email.
 */
export const ZTeamInvitationsFiltersSchema = z.object({
  status: z.nativeEnum(TeamMemberInviteStatus).optional(),
});

/**
 * The teams the viewer belongs to.
 */
export const ZTeamsFiltersSchema = z.object({
  query: ZQuerySchema,
  page: ZPageSchema,
  perPage: ZPerPageSchema,
});
