import { canExecuteOrganisationAction } from '@graffiti/lib/utils/organisations';
import { formatDocumentsPath } from '@graffiti/lib/utils/teams';
import { defineHandler } from 'void';
import { toHref } from '~/client/href';

import { requireOrganisation } from '../../../../src/server/organisation-access';

export const loader = defineHandler(async (c) => {
  const { organisation } = await requireOrganisation(c, { requiresManage: false });

  const [firstTeam] = organisation.teams;

  if (firstTeam) {
    return c.redirect(toHref(formatDocumentsPath(firstTeam.url)));
  }

  if (canExecuteOrganisationAction('MANAGE_ORGANISATION', organisation.currentOrganisationRole)) {
    return c.redirect(`/o/${organisation.url}/settings/teams`);
  }

  return c.redirect('/settings/organisations');
});
