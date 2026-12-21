import { OrganisationGroupType, OrganisationMemberRole } from '@graffiti/db/enums';
import { z } from 'zod';

const ZPageSchema = z.number().int().min(1).optional();
const ZPerPageSchema = z.number().int().min(1).max(100).optional();
const ZQuerySchema = z
  .string()
  .max(200)
  .optional()
  .transform((query) => query || undefined);

const uniqueSorted = <T extends string>(values: Array<T> | undefined) =>
  values && values.length > 0 ? [...new Set(values)].sort() : undefined;

export const ZTeamMembersFiltersSchema = z.object({
  teamId: z.number().int(),
  query: ZQuerySchema,
  page: ZPageSchema,
  perPage: ZPerPageSchema,
});

export const ZTeamGroupsFiltersSchema = z.object({
  teamId: z.number().int(),
  teamGroupId: z.string().optional(),
  organisationRoles: z.array(z.nativeEnum(OrganisationMemberRole)).optional().transform(uniqueSorted),
  types: z.array(z.nativeEnum(OrganisationGroupType)).optional().transform(uniqueSorted),
  query: ZQuerySchema,
  page: ZPageSchema,
  perPage: ZPerPageSchema,
});

export const ZTeamsFiltersSchema = z.object({
  organisationId: z.string().min(1),
  query: ZQuerySchema,
  page: ZPageSchema,
  perPage: ZPerPageSchema,
});
