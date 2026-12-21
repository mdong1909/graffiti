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
import { notifyTeamDataChanged } from '~/client/team/team-data-changed';
import { TeamGroupIdView } from '~/client/team/views';
import { useCurrentTeam } from '~/providers/team';

type TeamMemberInheritDisableDialogProps = {
  group: {
    id: string;
  };
};

export const TeamMemberInheritDisableDialog = ({ group }: TeamMemberInheritDisableDialogProps) => {
  const { toast } = useToast();
  const team = useCurrentTeam();

  const fate = useFateClient();

  const [isPending, setIsPending] = useState(false);

  const disableAccess = async () => {
    setIsPending(true);

    try {
      await unwrapMutation(
        fate.mutations.teamGroup.delete({
          input: {
            teamId: team.id,
            teamGroupId: group.id,
          },
          view: TeamGroupIdView,
        }),
      );

      notifyTeamDataChanged();

      toast({
        title: 'Access disabled',
        duration: 5000,
      });
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'We encountered an unknown error while attempting to disable access.',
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
        <Button variant="outline">Disable access</Button>
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription className="mt-4">
            You are about to remove default access to this team for all organisation members. Any members not explicitly
            added to this team will no longer have access.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              Cancel
            </Button>
          </DialogClose>

          <Button type="submit" variant="destructive" loading={isPending} onClick={() => void disableAccess()}>
            Disable
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
