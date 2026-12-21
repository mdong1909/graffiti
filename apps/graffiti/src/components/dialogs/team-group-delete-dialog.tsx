import type { TeamMemberRole } from '@graffiti/db/enums';
import { isTeamRoleWithinUserHierarchy } from '@graffiti/lib/utils/teams';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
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

import { useCurrentTeam } from '~/providers/team';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { notifyTeamDataChanged } from '~/client/team/team-data-changed';
import { TeamGroupIdView } from '~/client/team/views';

export type TeamGroupDeleteDialogProps = {
  trigger?: React.ReactNode;
  teamGroupId: string;
  teamGroupName: string;
  teamGroupRole: TeamMemberRole;
};

export const TeamGroupDeleteDialog = ({
  trigger,
  teamGroupId,
  teamGroupName,
  teamGroupRole,
}: TeamGroupDeleteDialogProps) => {
  const [open, setOpen] = useState(false);

  const { toast } = useToast();

  const team = useCurrentTeam();

  const fate = useFateClient();

  const [isDeleting, setIsDeleting] = useState(false);

  const deleteGroup = async () => {
    setIsDeleting(true);

    try {
      await unwrapMutation(
        fate.mutations.teamGroup.delete({
          input: {
            teamId: team.id,
            teamGroupId,
          },
          view: TeamGroupIdView,
        }),
      );

      notifyTeamDataChanged();

      toast({
        title: 'Success',
        description: 'You have successfully removed this group from the team.',
        duration: 5000,
      });

      setOpen(false);
    } catch {
      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to remove this group. Please try again later.',
        variant: 'destructive',
        duration: 10_000,
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !isDeleting && setOpen(value)}>
      <DialogTrigger asChild>{trigger ?? <Button variant="secondary">Delete team group</Button>}</DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription className="mt-4">
            You are about to remove the following group from <span className="font-semibold">{team.name}</span>.
          </DialogDescription>
        </DialogHeader>

        {isTeamRoleWithinUserHierarchy(team.currentTeamRole, teamGroupRole) ? (
          <>
            <Alert variant="neutral">
              <AlertDescription className="text-center font-semibold">{teamGroupName}</AlertDescription>
            </Alert>

            <fieldset disabled={isDeleting}>
              <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button type="submit" variant="destructive" loading={isDeleting} onClick={() => void deleteGroup()}>
                  Delete
                </Button>
              </DialogFooter>
            </fieldset>
          </>
        ) : (
          <>
            <Alert variant="neutral">
              <AlertDescription className="text-center font-semibold">
                You cannot delete a group which has a higher role than you.
              </AlertDescription>
            </Alert>

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
