import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { ZGetOrganisationSessionResponseSchema } from '@graffiti/lib/types/organisation/organisation-session';
import type { TGetOrganisationSessionResponse } from '@graffiti/lib/types/organisation/organisation-session';
import type { useFateClient } from 'react-fate';

import { ViewerOrganisationSessionView, viewerOrganisationSessionRequest } from './viewer/views';

type FateClient = ReturnType<typeof useFateClient>;

/**
 * Reads the signed-in user's organisations through fate for `SessionProvider`'s background refresh. Throws when the
 * request fails, which the provider tells apart from a network error.
 */
export const loadOrganisations = async (fate: FateClient): Promise<TGetOrganisationSessionResponse> => {
  const { viewer } = await fate.request(viewerOrganisationSessionRequest(), {
    mode: 'network-only',
  });

  if (!viewer) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  const { data } = await fate.readView(ViewerOrganisationSessionView, viewer);

  return parseOrganisationSession(data.organisationSession);
};

/**
 * The organisations from the viewer's JSON text, with the organisation, claim and team dates turned back into
 * `Date`s.
 */
export const parseOrganisationSession = (json: string): TGetOrganisationSessionResponse =>
  ZGetOrganisationSessionResponseSchema.parse(
    JSON.parse(json, (key, value: unknown) =>
      DATE_KEYS.has(key) && typeof value === 'string' ? new Date(value) : value,
    ),
  );

const DATE_KEYS = new Set(['createdAt', 'updatedAt']);
