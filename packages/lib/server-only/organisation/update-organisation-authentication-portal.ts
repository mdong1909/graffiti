import { db } from '@graffiti/db';
import { organisationAuthenticationPortals } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';
import { getEncryptionKey } from '../../constants/crypto';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/organisations';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { symmetricDecrypt, symmetricEncrypt } from '../../universal/crypto';
import { buildOrganisationAccessCondition } from './organisation-access';
import {
  buildOrganisationOidcConfig,
  deleteOrganisationSsoProvider,
  fetchOidcDiscoveryDocument,
  upsertOrganisationSsoProvider,
} from './organisation-sso-provider';

import type { TUpdateOrganisationAuthenticationPortalRequest } from '../../types/organisation/update-organisation-authentication-portal';

type UpdateOrganisationAuthenticationPortalOptions = {
  userId: number;
  organisationId: string;
  data: TUpdateOrganisationAuthenticationPortalRequest['data'];
};

/**
 * Saves the organisation's SSO portal, for its managers when its claim allows one, and registers or removes its OIDC provider.
 */
export const updateOrganisationAuthenticationPortal = async ({
  userId,
  organisationId,
  data,
}: UpdateOrganisationAuthenticationPortalOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) =>
      buildOrganisationAccessCondition(organisation, {
        organisationId,
        userId,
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
        userId,
        oidcConfig,
      });

      return;
    }

    await deleteOrganisationSsoProvider(tx, organisation.id);
  });
};

const requireEncryptionKey = () => {
  const encryptionKey = getEncryptionKey();

  if (!encryptionKey) {
    throw new Error('Missing ENCRYPTION_KEY');
  }

  return encryptionKey;
};
