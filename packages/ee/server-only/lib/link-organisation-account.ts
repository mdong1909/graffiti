import { getOrganisationAuthenticationPortalOptions } from '@graffiti/auth/server/lib/utils/organisation-portal';
import { db } from '@graffiti/db';
import { UserSecurityAuditLogType } from '@graffiti/db/enums';
import { accounts, organisationMembers, userSecurityAuditLogs, users, verificationTokens } from '@graffiti/db/schema';
import {
  ORGANISATION_ACCOUNT_LINK_VERIFICATION_TOKEN_IDENTIFIER,
  ORGANISATION_USER_ACCOUNT_TYPE,
} from '@graffiti/lib/constants/organisations';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { addUserToOrganisation } from '@graffiti/lib/server-only/organisation/accept-organisation-invitation';
import { ZOrganisationAccountLinkMetadataSchema } from '@graffiti/lib/types/organisation';
import type { RequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { logger } from '@graffiti/lib/utils/logger';
import { and, eq } from 'drizzle-orm';

export interface LinkOrganisationAccountOptions {
  token: string;
  requestMeta: RequestMetadata;
}

export const linkOrganisationAccount = async ({ token, requestMeta }: LinkOrganisationAccountOptions) => {
  // Delete the token since it contains unnecessary sensitive data.
  const [verificationToken] = await db
    .delete(verificationTokens)
    .where(
      and(
        eq(verificationTokens.token, token),
        eq(verificationTokens.identifier, ORGANISATION_ACCOUNT_LINK_VERIFICATION_TOKEN_IDENTIFIER),
      ),
    )
    .returning();

  if (!verificationToken) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'Verification token not found, used or expired',
    });
  }

  if (verificationToken.completed) {
    throw new AppError('ALREADY_USED');
  }

  if (verificationToken.expires < new Date()) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'Verification token not found, used or expired',
    });
  }

  const tokenMetadata = ZOrganisationAccountLinkMetadataSchema.safeParse(verificationToken.metadata);

  if (!tokenMetadata.success) {
    logger.error({ err: tokenMetadata.error }, 'Invalid token metadata');

    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'Verification token not found, used or expired',
    });
  }

  const user = await db.query.users.findFirst({
    where: eq(users.id, verificationToken.userId),
    columns: {
      id: true,
      emailVerified: true,
    },
    with: {
      accounts: {
        columns: {
          provider: true,
          providerAccountId: true,
        },
      },
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'User not found',
    });
  }

  const { clientOptions, organisation } = await getOrganisationAuthenticationPortalOptions({
    type: 'id',
    organisationId: tokenMetadata.data.organisationId,
  });

  const organisationMember = await db.query.organisationMembers.findFirst({
    where: and(
      eq(organisationMembers.userId, user.id),
      eq(organisationMembers.organisationId, tokenMetadata.data.organisationId),
    ),
  });

  const oauthConfig = tokenMetadata.data.oauthConfig;

  const userAlreadyLinked = user.accounts.find(
    (account) => account.provider === clientOptions.id && account.providerAccountId === oauthConfig.providerAccountId,
  );

  if (organisationMember && userAlreadyLinked) {
    return;
  }

  // Link the user if not linked yet.
  if (!userAlreadyLinked) {
    await db.transaction(async (tx) => {
      await tx.insert(accounts).values({
        type: ORGANISATION_USER_ACCOUNT_TYPE,
        provider: clientOptions.id,
        providerAccountId: oauthConfig.providerAccountId,
        access_token: oauthConfig.accessToken,
        expires_at: oauthConfig.expiresAt,
        token_type: 'Bearer',
        id_token: oauthConfig.idToken,
        userId: user.id,
      });

      // Log link event.
      await tx.insert(userSecurityAuditLogs).values({
        userId: user.id,
        ipAddress: requestMeta.ipAddress,
        userAgent: requestMeta.userAgent,
        type: UserSecurityAuditLogType.ORGANISATION_SSO_LINK,
      });

      // If account already exists in an unverified state, remove the password to ensure
      // they cannot sign in using that method since we cannot confirm the password
      // was set by the user.
      if (!user.emailVerified) {
        await tx
          .update(users)
          .set({
            emailVerified: new Date(),
            password: null,
            // Todo: (RR7) Will need to update the "password" account after the migration.
          })
          .where(eq(users.id, user.id));
      }
    });
  }

  // Only add the user to the organisation if they are not already a member.
  // Done outside the above transaction to avoid nested transactions and
  // holding connections during the job trigger network I/O.
  if (!organisationMember) {
    await addUserToOrganisation({
      userId: user.id,
      organisationId: tokenMetadata.data.organisationId,
      organisationGroups: organisation.groups,
      organisationMemberRole: organisation.organisationAuthenticationPortal.defaultOrganisationRole,
    });
  }
};
