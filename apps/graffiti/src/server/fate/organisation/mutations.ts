import { db } from '@graffiti/db';
import { OrganisationMemberRole, OrganisationType } from '@graffiti/db/enums';
import { isUniqueViolation } from '@graffiti/db/errors';
import { organisationGroups, organisations, users } from '@graffiti/db/schema';
import { AdminRuleEngine } from '@graffiti/ee/server-only/admin-rules/admin-rule-engine';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/organisations';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { createOrganisation } from '@graffiti/lib/server-only/organisation/create-organisation';
import { createOrganisationGroup } from '@graffiti/lib/server-only/organisation/create-organisation-group';
import { createOrganisationMemberInvites } from '@graffiti/lib/server-only/organisation/create-organisation-member-invites';
import { deleteOrganisation } from '@graffiti/lib/server-only/organisation/delete-organisation';
import { deleteOrganisationGroup } from '@graffiti/lib/server-only/organisation/delete-organisation-group';
import { deleteOrganisationMemberInvites } from '@graffiti/lib/server-only/organisation/delete-organisation-member-invites';
import { deleteOrganisationMembers } from '@graffiti/lib/server-only/organisation/delete-organisation-members';
import { getOrganisationsForUser } from '@graffiti/lib/server-only/organisation/get-organisations-for-user';
import { leaveOrganisation } from '@graffiti/lib/server-only/organisation/leave-organisation';
import { buildOrganisationAccessCondition } from '@graffiti/lib/server-only/organisation/organisation-access';
import { resendOrganisationMemberInvitation } from '@graffiti/lib/server-only/organisation/resend-organisation-member-invite';
import { updateOrganisationAuthenticationPortal } from '@graffiti/lib/server-only/organisation/update-organisation-authentication-portal';
import { updateOrganisationGroup } from '@graffiti/lib/server-only/organisation/update-organisation-group';
import { updateOrganisationMember } from '@graffiti/lib/server-only/organisation/update-organisation-member';
import { updateOrganisationSettings } from '@graffiti/lib/server-only/organisation/update-organisation-settings';
import { getSubscriptionClaim } from '@graffiti/lib/server-only/subscription/get-subscription-claim';
import { ZCreateOrganisationRequestSchema } from '@graffiti/lib/types/organisation/create-organisation';
import { ZCreateOrganisationGroupRequestSchema } from '@graffiti/lib/types/organisation/create-organisation-group';
import { ZCreateOrganisationMemberInvitesRequestSchema } from '@graffiti/lib/types/organisation/create-organisation-member-invites';
import { ZUpdateOrganisationRequestSchema } from '@graffiti/lib/types/organisation/update-organisation';
import { ZUpdateOrganisationAuthenticationPortalRequestSchema } from '@graffiti/lib/types/organisation/update-organisation-authentication-portal';
import { ZUpdateOrganisationGroupRequestSchema } from '@graffiti/lib/types/organisation/update-organisation-group';
import { ZUpdateOrganisationSettingsRequestSchema } from '@graffiti/lib/types/organisation/update-organisation-settings';
import { INTERNAL_CLAIM_ID } from '@graffiti/lib/types/subscription';
import { logger } from '@graffiti/lib/utils/logger';
import { dataView } from '@nkzw/fate/server';
import type { Entity } from '@nkzw/fate/server';
import { and, eq, ne } from 'drizzle-orm';
import { z } from 'zod';

import type { FateContext } from '../context';
import { readRecord, viewerMutation } from '../define';
import type { FateSelection } from '../define';
import { organisationDataView, organisationSettingsDataView, withOrganisationDetails } from './types';
import type { OrganisationRecord, OrganisationSettings, OrganisationSettingsRecord } from './types';

export type SavedOrganisationSettingsRecord = {
  /**
   * The organisation's id.
   */
  id: string;
  /**
   * The rules the CSS sanitiser dropped, as JSON text (an array of `{ detail, line? }`).
   */
  cssWarnings: string;
  settings: OrganisationSettingsRecord | null;
};

/**
 * What saving an organisation's settings answers: the saved settings, and what the CSS sanitiser dropped. Never
 * readable by id.
 */
export const savedOrganisationSettingsDataView = dataView<SavedOrganisationSettingsRecord>('SavedOrganisationSettings')(
  {
    id: true,
    cssWarnings: true,
    settings: organisationSettingsDataView,
  },
);

export type SavedOrganisationSettings = Entity<
  typeof savedOrganisationSettingsDataView,
  'SavedOrganisationSettings',
  { settings: OrganisationSettings | null }
>;

const ZOrganisationIdSchema = z.object({
  organisationId: z.string(),
});

export const ZUpdateOrganisationMemberInputSchema = z.object({
  organisationId: z.string(),
  organisationMemberId: z.string(),
  data: z.object({
    role: z.nativeEnum(OrganisationMemberRole),
  }),
});

export const ZDeleteOrganisationMemberInputSchema = z.object({
  organisationId: z.string(),
  organisationMemberId: z.string(),
});

export const ZDeleteOrganisationMembersInputSchema = z.object({
  organisationId: z.string(),
  organisationMemberIds: z.array(z.string()).refine((items) => new Set(items).size === items.length, {
    message: 'Organisation member ids must be unique, no duplicate values allowed',
  }),
});

export const ZDeleteOrganisationMemberInvitesInputSchema = z.object({
  organisationId: z.string(),
  invitationIds: z.array(z.string()).refine((items) => new Set(items).size === items.length, {
    message: 'Invitation IDs must be unique, no duplicate values allowed',
  }),
});

export const ZResendOrganisationMemberInviteInputSchema = z.object({
  organisationId: z.string(),
  invitationId: z.string(),
});

export const ZDeleteOrganisationGroupInputSchema = z.object({
  organisationId: z.string(),
  groupId: z.string(),
});

/**
 * Member, group and invite mutations answer with their organisation, read before the write: the write can take the
 * viewer out of it (leaving, deleting it), and the page refetches its tables itself.
 */
export const organisationMutations = {
  'organisation.create': viewerMutation({
    type: 'Organisation',
    input: ZCreateOrganisationRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { name } = input;

      const actingUser = await findActingUser(viewer.id);

      const adminRuleEngine = new AdminRuleEngine({
        requestMetadata: ctx.metadata.requestMetadata,
        requestSource: ctx.metadata.source,
      });

      await adminRuleEngine.runAndAssert({
        trigger: 'ORGANISATION_NAME_CHANGED',
        user: actingUser,
        organisation: null,
        newName: name,
      });

      const freeSubscriptionClaim = await getSubscriptionClaim(INTERNAL_CLAIM_ID.FREE);

      const organisation = await createOrganisation({
        userId: viewer.id,
        name,
        type: OrganisationType.ORGANISATION,
        claim: freeSubscriptionClaim,
      });

      return await readOrganisation(ctx, viewer.id, organisation.id, selection);
    },
  }),

  'organisation.update': viewerMutation({
    type: 'Organisation',
    input: ZUpdateOrganisationRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { organisationId, data } = input;
      const userId = viewer.id;

      const existingOrganisation = await db.query.organisations.findFirst({
        where: (organisation) =>
          buildOrganisationAccessCondition(organisation, {
            organisationId,
            userId,
            roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
          }),
      });

      if (!existingOrganisation) {
        throw new AppError(AppErrorCode.NOT_FOUND, {
          message: 'Organisation not found',
        });
      }

      // Checked up front so rules never run for a rename the unique constraint would reject.
      const organisationWithUrl = await db.query.organisations.findFirst({
        where: and(eq(organisations.url, data.url), ne(organisations.id, organisationId)),
        columns: {
          id: true,
        },
      });

      if (organisationWithUrl) {
        throw new AppError(AppErrorCode.ALREADY_EXISTS, {
          message: 'Organisation URL already exists.',
        });
      }

      if (existingOrganisation.name !== data.name) {
        const actingUser = await findActingUser(userId);

        const adminRuleEngine = new AdminRuleEngine({
          requestMetadata: ctx.metadata.requestMetadata,
          requestSource: ctx.metadata.source,
        });

        await adminRuleEngine.runAndAssert({
          trigger: 'ORGANISATION_NAME_CHANGED',
          user: actingUser,
          organisation: existingOrganisation,
          newName: data.name,
        });
      }

      await db
        .update(organisations)
        .set({
          name: data.name,
          url: data.url,
        })
        .where(eq(organisations.id, organisationId))
        .catch((error: unknown) => {
          logger.error(error);

          if (isUniqueViolation(error)) {
            throw new AppError(AppErrorCode.ALREADY_EXISTS, {
              message: 'Organisation URL already exists.',
            });
          }

          throw error;
        });

      return await readOrganisation(ctx, userId, organisationId, selection);
    },
  }),

  'organisation.delete': viewerMutation({
    type: 'Organisation',
    input: ZOrganisationIdSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { organisationId } = input;

      const organisation = await db.query.organisations.findFirst({
        where: (organisation) =>
          buildOrganisationAccessCondition(organisation, {
            organisationId,
            userId: viewer.id,
            roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['DELETE_ORGANISATION'],
          }),
        columns: {
          id: true,
        },
        with: {
          owner: {
            columns: {
              id: true,
            },
          },
          teams: {
            columns: {
              id: true,
            },
          },
        },
      });

      if (!organisation) {
        throw new AppError(AppErrorCode.UNAUTHORIZED, {
          message: 'You are not authorized to delete this organisation',
        });
      }

      return await writeThenReadOrganisation(ctx, viewer.id, organisationId, selection, async () => {
        await deleteOrganisation({ organisation });
      });
    },
  }),

  'organisation.leave': viewerMutation({
    type: 'Organisation',
    input: ZOrganisationIdSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { organisationId } = input;

      return await writeThenReadOrganisation(ctx, viewer.id, organisationId, selection, async () => {
        await leaveOrganisation({
          userId: viewer.id,
          organisationId,
        });
      });
    },
  }),

  'organisation.updateSettings': viewerMutation({
    type: 'SavedOrganisationSettings',
    input: ZUpdateOrganisationSettingsRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { organisationId, data } = input;

      const { cssWarnings } = await updateOrganisationSettings({
        userId: viewer.id,
        organisationId,
        data,
      });

      const organisation = await findOrganisation(viewer.id, organisationId);

      if (!organisation) {
        throw new AppError(AppErrorCode.NOT_FOUND);
      }

      const { settings } = await withOrganisationDetails(ctx, organisation, ['settings.id']);

      return await readRecord(
        ctx,
        savedOrganisationSettingsDataView,
        {
          id: organisationId,
          cssWarnings: JSON.stringify(cssWarnings && cssWarnings.length > 0 ? cssWarnings : []),
          settings,
        },
        selection,
      );
    },
  }),

  'organisation.updateAuthenticationPortal': viewerMutation({
    type: 'Organisation',
    input: ZUpdateOrganisationAuthenticationPortalRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { organisationId, data } = input;

      await updateOrganisationAuthenticationPortal({
        userId: viewer.id,
        organisationId,
        data,
      });

      return await readOrganisation(ctx, viewer.id, organisationId, selection);
    },
  }),

  'organisationMember.update': viewerMutation({
    type: 'Organisation',
    input: ZUpdateOrganisationMemberInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { organisationId, organisationMemberId, data } = input;

      return await writeThenReadOrganisation(ctx, viewer.id, organisationId, selection, async () => {
        await updateOrganisationMember({
          userId: viewer.id,
          organisationId,
          organisationMemberId,
          role: data.role,
        });
      });
    },
  }),

  'organisationMember.delete': viewerMutation({
    type: 'Organisation',
    input: ZDeleteOrganisationMemberInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { organisationId, organisationMemberId } = input;

      return await writeThenReadOrganisation(ctx, viewer.id, organisationId, selection, async () => {
        await deleteOrganisationMembers({
          userId: viewer.id,
          organisationId,
          organisationMemberIds: [organisationMemberId],
        });
      });
    },
  }),

  'organisationMember.deleteMany': viewerMutation({
    type: 'Organisation',
    input: ZDeleteOrganisationMembersInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { organisationId, organisationMemberIds } = input;

      return await writeThenReadOrganisation(ctx, viewer.id, organisationId, selection, async () => {
        await deleteOrganisationMembers({
          userId: viewer.id,
          organisationId,
          organisationMemberIds,
        });
      });
    },
  }),

  'organisationInvite.createMany': viewerMutation({
    type: 'Organisation',
    input: ZCreateOrganisationMemberInvitesRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { organisationId, invitations } = input;

      return await writeThenReadOrganisation(ctx, viewer.id, organisationId, selection, async () => {
        await createOrganisationMemberInvites({
          userId: viewer.id,
          userName: viewer.name || '',
          organisationId,
          invitations,
        });
      });
    },
  }),

  'organisationInvite.deleteMany': viewerMutation({
    type: 'Organisation',
    input: ZDeleteOrganisationMemberInvitesInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { organisationId, invitationIds } = input;

      return await writeThenReadOrganisation(ctx, viewer.id, organisationId, selection, async () => {
        await deleteOrganisationMemberInvites({
          userId: viewer.id,
          organisationId,
          invitationIds,
        });
      });
    },
  }),

  'organisationInvite.resend': viewerMutation({
    type: 'Organisation',
    input: ZResendOrganisationMemberInviteInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { organisationId, invitationId } = input;

      return await writeThenReadOrganisation(ctx, viewer.id, organisationId, selection, async () => {
        await resendOrganisationMemberInvitation({
          userId: viewer.id,
          userName: viewer.name || '',
          organisationId,
          invitationId,
        });
      });
    },
  }),

  'organisationGroup.create': viewerMutation({
    type: 'Organisation',
    input: ZCreateOrganisationGroupRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { organisationId, organisationRole, name, memberIds } = input;

      return await writeThenReadOrganisation(ctx, viewer.id, organisationId, selection, async () => {
        await createOrganisationGroup({
          userId: viewer.id,
          organisationId,
          organisationRole,
          name,
          memberIds,
        });
      });
    },
  }),

  'organisationGroup.update': viewerMutation({
    type: 'Organisation',
    input: ZUpdateOrganisationGroupRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { id, ...data } = input;

      await updateOrganisationGroup({
        userId: viewer.id,
        id,
        data,
      });

      const group = await db.query.organisationGroups.findFirst({
        where: eq(organisationGroups.id, id),
        columns: {
          organisationId: true,
        },
      });

      return await readOrganisation(ctx, viewer.id, group?.organisationId ?? '', selection);
    },
  }),

  'organisationGroup.delete': viewerMutation({
    type: 'Organisation',
    input: ZDeleteOrganisationGroupInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { organisationId, groupId } = input;

      return await writeThenReadOrganisation(ctx, viewer.id, organisationId, selection, async () => {
        await deleteOrganisationGroup({
          userId: viewer.id,
          organisationId,
          groupId,
        });
      });
    },
  }),
};

const findActingUser = async (userId: number) => {
  const actingUser = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
      twoFactorEnabled: true,
    },
  });

  if (!actingUser) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'User not found',
    });
  }

  return actingUser;
};

const findOrganisation = async (userId: number, organisationId: string): Promise<OrganisationRecord | null> => {
  const [organisation] = await getOrganisationsForUser({
    userId,
    ids: [organisationId],
  });

  if (!organisation) {
    return null;
  }

  return {
    ...organisation,
    createdAt: organisation.createdAt.toISOString(),
    settings: null,
    quotaFlags: null,
    authenticationPortal: null,
  };
};

/**
 * The organisation as the client selected it, after a write the library let the viewer make, so a member is found.
 */
const readOrganisation = async (ctx: FateContext, userId: number, organisationId: string, selection: FateSelection) => {
  const organisation = await findOrganisation(userId, organisationId);

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  return await readRecord(
    ctx,
    organisationDataView,
    await withOrganisationDetails(ctx, organisation, selection.select),
    selection,
  );
};

/**
 * Runs a write whose library call checks the viewer, then answers with the organisation as it was read before the
 * write: the write can take the viewer out of it. A viewer who is not a member gets the library's own refusal.
 */
const writeThenReadOrganisation = async (
  ctx: FateContext,
  userId: number,
  organisationId: string,
  selection: FateSelection,
  write: () => Promise<void>,
) => {
  const organisation = await findOrganisation(userId, organisationId);

  await write();

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  return await readRecord(ctx, organisationDataView, organisation, selection);
};
