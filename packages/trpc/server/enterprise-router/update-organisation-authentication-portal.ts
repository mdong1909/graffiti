import { db } from '@graffiti/db';
import { organisationAuthenticationPortals } from '@graffiti/db/schema';
import { getEncryptionKey } from '@graffiti/lib/constants/crypto';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/organisations';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { buildOrganisationAccessCondition } from '@graffiti/lib/server-only/organisation/organisation-access';
import {
  buildOrganisationOidcConfig,
  deleteOrganisationSsoProvider,
  fetchOidcDiscoveryDocument,
  upsertOrganisationSsoProvider,
} from '@graffiti/lib/server-only/organisation/organisation-sso-provider';
import { symmetricDecrypt, symmetricEncrypt } from '@graffiti/lib/universal/crypto';
import { eq } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import {
  ZUpdateOrganisationAuthenticationPortalRequestSchema,
  ZUpdateOrganisationAuthenticationPortalResponseSchema,
} from './update-organisation-authentication-portal.types';

export const updateOrganisationAuthenticationPortalRoute = authenticatedProcedure
  .input(ZUpdateOrganisationAuthenticationPortalRequestSchema)
  .output(ZUpdateOrganisationAuthenticationPortalResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { organisationId, data } = input;
    const { user } = ctx;

    ctx.logger.info({
      input: {
        organisationId,
      },
    });

    const organisation = await db.query.organisations.findFirst({
      where: (organisation) =>
        buildOrganisationAccessCondition(organisation, {
          organisationId,
          userId: user.id,
          roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
        }),
      with: {
        organisationAuthenticationPortal: true,
        organisationClaim: true,
      },
    });

    if (!organisation) {
      throw new AppError(AppErrorCode.UNAUTHORIZED);
    }

    if (!organisation.organisationClaim.flags.authenticationPortal) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: 'Authentication portal is not allowed for this organisation',
      });
    }

    const {
      defaultOrganisationRole,
      enabled,
      clientId,
      clientSecret,
      wellKnownUrl,
      autoProvisionUsers,
      allowedDomains,
      allowPersonalOrganisations,
    } = data;

    if (
      enabled &&
      (!wellKnownUrl || !clientId || (!clientSecret && !organisation.organisationAuthenticationPortal.clientSecret))
    ) {
      throw new AppError(AppErrorCode.INVALID_BODY, {
        message: 'Client ID, client secret, and well known URL are required when authentication portal is enabled',
      });
    }

    // An empty string removes the stored secret; leaving it out keeps the stored one.
    const encryptedClientSecret = clientSecret
      ? symmetricEncrypt({
          key: requireEncryptionKey(),
          data: clientSecret,
        })
      : clientSecret;

    const oidcConfig = enabled
      ? buildOrganisationOidcConfig(await fetchOidcDiscoveryDocument(wellKnownUrl, fetch), {
          wellKnownUrl,
          clientId,
          clientSecret:
            clientSecret ||
            new TextDecoder().decode(
              symmetricDecrypt({
                key: requireEncryptionKey(),
                data: organisation.organisationAuthenticationPortal.clientSecret,
              }),
            ),
        })
      : null;

    await db.transaction(async (tx) => {
      await tx
        .update(organisationAuthenticationPortals)
        .set({
          defaultOrganisationRole,
          enabled,
          clientId,
          clientSecret: encryptedClientSecret,
          wellKnownUrl,
          autoProvisionUsers,
          allowedDomains,
          allowPersonalOrganisations,
        })
        .where(eq(organisationAuthenticationPortals.id, organisation.organisationAuthenticationPortal.id));

      if (oidcConfig) {
        await upsertOrganisationSsoProvider({
          tx,
          organisationId: organisation.id,
          userId: user.id,
          oidcConfig,
        });

        return;
      }

      await deleteOrganisationSsoProvider(tx, organisation.id);
    });
  });

const requireEncryptionKey = () => {
  const encryptionKey = getEncryptionKey();

  if (!encryptionKey) {
    throw new Error('Missing ENCRYPTION_KEY');
  }

  return encryptionKey;
};
