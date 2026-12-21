import { OrganisationGroupType, OrganisationMemberInviteStatus, OrganisationMemberRole } from '@graffiti/db/enums';
import { ZOrganisationAnalyticsRequestSchema } from '@graffiti/lib/types/organisation/organisation-analytics';
import { ZFindSearchParamsSchema } from '@graffiti/lib/types/search-params';
import { z } from 'zod';

/**
 * The id of a record a root picks by its arguments (a page of a table, an analytics window): the parsed arguments
 * in a fixed order, so the same arguments asked for twice are one record, and loading it by id needs nothing else.
 * Arguments the schema refuses pick no record.
 */
const defineArgsId = <Shape extends z.ZodRawShape>(schema: z.ZodObject<Shape>) => {
  const keys = Object.keys(schema.shape).sort();

  const toId = (args: unknown): string | null => {
    const parsed = schema.safeParse(args ?? {});

    if (!parsed.success) {
      return null;
    }

    const values = new Map(Object.entries(parsed.data));

    return JSON.stringify(keys.map((key) => values.get(key) ?? null));
  };

  const parse = (id: string): z.infer<typeof schema> | null => {
    let decoded: unknown;

    try {
      decoded = JSON.parse(id);
    } catch {
      return null;
    }

    const values = z.array(z.json()).safeParse(decoded);

    if (!values.success || values.data.length !== keys.length) {
      return null;
    }

    const args = Object.fromEntries(keys.map((key, index) => [key, values.data[index] ?? undefined]));
    const parsed = schema.safeParse(args);

    return parsed.success ? parsed.data : null;
  };

  return {
    toId,
    parse,
  };
};

const membersPage = defineArgsId(
  ZFindSearchParamsSchema.extend({
    organisationId: z.string().min(1),
    excludeTeamId: z.number().optional(),
  }),
);

const memberInvitesPage = defineArgsId(
  ZFindSearchParamsSchema.extend({
    organisationId: z.string().min(1),
    status: z.nativeEnum(OrganisationMemberInviteStatus).optional(),
  }),
);

const groupsPage = defineArgsId(
  ZFindSearchParamsSchema.extend({
    organisationId: z.string().min(1),
    organisationGroupId: z.string().optional(),
    organisationRoles: z.nativeEnum(OrganisationMemberRole).array().optional(),
    types: z.nativeEnum(OrganisationGroupType).array().optional(),
    excludeTeamId: z.number().optional(),
  }),
);

const invitations = defineArgsId(
  z.object({
    status: z.nativeEnum(OrganisationMemberInviteStatus).optional(),
  }),
);

const analytics = defineArgsId(ZOrganisationAnalyticsRequestSchema);

export const organisationMembersPageId = membersPage.toId;
export const parseOrganisationMembersPageId = membersPage.parse;

export const organisationMemberInvitesPageId = memberInvitesPage.toId;
export const parseOrganisationMemberInvitesPageId = memberInvitesPage.parse;

export const organisationGroupsPageId = groupsPage.toId;
export const parseOrganisationGroupsPageId = groupsPage.parse;

export const organisationInvitationsId = invitations.toId;
export const parseOrganisationInvitationsId = invitations.parse;

export const organisationAnalyticsId = analytics.toId;
export const parseOrganisationAnalyticsId = analytics.parse;
