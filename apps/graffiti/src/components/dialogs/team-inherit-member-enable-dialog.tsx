import { OrganisationGroupType, OrganisationMemberRole, TeamMemberRole } from '@graffiti/db/enums';
import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useOrganisationGroups } from '~/client/organisation/use-organisation-pages';
import { notifyTeamDataChanged } from '~/client/team/team-data-changed';
import { TeamIdView } from '~/client/team/views';
import { useCurrentTeam } from '~/providers/team';

export const TeamMemberInheritEnableDialog = () => {
  const organisation = useCurrentOrganisation();
  const team = useCurrentTeam();

  const { toast } = useToast();
  const fate = useFateClient();

  const [isPending, setIsPending] = useState(false);

  const organisationGroupQuery = useOrganisationGroups({
    organisationId: organisation.id,
    perPage: 1,
    types: [OrganisationGroupType.INTERNAL_ORGANISATION],
    organisationRoles: [OrganisationMemberRole.MEMBER],
  });

  const memberAccessGroupId = organisationGroupQuery.data?.groups.items[0]?.node.id;

  const enableAccessGroup = async () => {
    if (!memberAccessGroupId) {
      return;
    }

    setIsPending(true);

    try {
      await unwrapMutation(
        fate.mutations.teamGroup.createMany({
          input: {
            teamId: team.id,
            groups: [
              {
                organisationGroupId: memberAccessGroupId,
                teamRole: TeamMemberRole.MEMBER,
              },
            ],
          },
          view: TeamIdView,
        }),
      );

      notifyTeamDataChanged();

      toast({
        title: 'Access enabled',
        duration: 5000,
      });
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'We encountered an unknown error while attempting to enable access.',
        variant: 'destructive',
        duration: 5000,
      });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Enable access</Button>
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription className="mt-4">
            You are about to give all organisation members access to this team under their organisation role.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              Cancel
            </Button>
          </DialogClose>

          <Button
            type="submit"
            disabled={organisationGroupQuery.isLoading}
            loading={isPending}
            onClick={enableAccessGroup}
          >
            Enable
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
