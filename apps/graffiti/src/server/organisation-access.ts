import { canExecuteOrganisationAction } from '@graffiti/lib/utils/organisations';
import { getOrganisationSession } from '@graffiti/trpc/server/organisation-router/get-organisation-session';
import type { OrganisationSession } from '@graffiti/trpc/server/organisation-router/get-organisation-session.types';
import { HTTPException } from 'hono/http-exception';
import type { requireAuth } from 'void/auth';

import { requireSession } from './require-session';

type AuthContext = Parameters<typeof requireAuth>[0];

type OrganisationLike = Pick<OrganisationSession, 'url' | 'currentOrganisationRole'>;

type OrganisationAccess<T extends OrganisationLike> =
  | { status: 'ok'; organisation: T }
  | { status: 'not-found' }
  | { status: 'forbidden' };

/**
 * Settings pages are for organisation managers and admins; the rest of `/o/:orgUrl` is for any member.
 */
export const resolveOrganisationAccess = <T extends OrganisationLike>({
  organisations,
  orgUrl,
  requiresManage,
}: {
  organisations: Array<T>;
  orgUrl: string | undefined;
  requiresManage: boolean;
}): OrganisationAccess<T> => {
  const organisation = organisations.find((item) => item.url === orgUrl);

  if (!organisation) {
    return { status: 'not-found' };
  }

  if (requiresManage && !canExecuteOrganisationAction('MANAGE_ORGANISATION', organisation.currentOrganisationRole)) {
    return { status: 'forbidden' };
  }

  return { status: 'ok', organisation };
};

/**
 * The organisation in the URL for a page loader or action. Throws a 404 when the signed-in user is not
 * a member (the same answer as for an organisation that does not exist) and a 403 when `requiresManage`
 * is set and their role cannot manage the organisation.
 */
export const requireOrganisation = async (c: AuthContext, options: { requiresManage: boolean }) => {
  const { user } = requireSession(c);

  const access = resolveOrganisationAccess({
    organisations: await getOrganisationSession({ userId: user.id }),
    orgUrl: c.req.param('orgUrl'),
    requiresManage: options.requiresManage,
  });

  if (access.status === 'not-found') {
    throw new HTTPException(404, { message: 'Organisation not found' });
  }

  if (access.status === 'forbidden') {
    throw new HTTPException(403, { message: 'You are not authorized to access this page.' });
  }

  return { user, organisation: access.organisation };
};
