import { useCurrentOrganisation } from '@documenso/lib/client-only/providers/organisation';
import { canExecuteOrganisationAction } from '@documenso/lib/utils/organisations';
import { formatDocumentsPath } from '@documenso/lib/utils/teams';
import { Navigate } from 'react-router';

export default function OrganisationIndexPage() {
  const organisation = useCurrentOrganisation();

  const [firstTeam] = organisation.teams;

  if (firstTeam) {
    return <Navigate to={formatDocumentsPath(firstTeam.url)} replace />;
  }

  if (canExecuteOrganisationAction('MANAGE_ORGANISATION', organisation.currentOrganisationRole)) {
    return <Navigate to={`/o/${organisation.url}/settings/teams`} replace />;
  }

  return <Navigate to="/settings/organisations" replace />;
}
