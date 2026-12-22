import type { TeamMemberRole } from '@graffiti/db/enums';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { TEAM_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/teams-translations';
import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { Alert } from '@graffiti/ui/primitives/alert';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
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
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useAsyncAction } from '~/client/fate/use-async-action';
import { TeamIdView } from '~/client/team/views';
import classes from './dialogs.module.css';

export type TeamLeaveDialogProps = {
  teamId: number;
  teamName: string;
  teamAvatarImageId?: string | null;
  role: TeamMemberRole;
  onLeft?: () => void;
  trigger?: React.ReactNode;
};

export const TeamLeaveDialog = ({
  trigger,
  teamId,
  teamName,
  teamAvatarImageId,
  role,
  onLeft,
}: TeamLeaveDialogProps) => {
  const [open, setOpen] = useState(false);

  const { toast } = useToast();

  const fate = useFateClient();
  const { refreshSession } = useSession();

  const { mutateAsync: leaveTeam, isPending: isLeavingTeam } = useAsyncAction(
    async (input: { teamId: number }) =>
      await unwrapMutation(
        fate.mutations.team.leave({
          input,
          view: TeamIdView,
        }),
      ),
    {
      onSuccess: async () => {
        onLeft?.();

        await refreshSession();

        toast({
          title: 'Success',
          description: 'You have successfully left this team.',
          duration: 5000,
        });

        setOpen(false);
      },
      onError: () => {
        toast({
          title: 'An unknown error occurred',
          description: 'We encountered an unknown error while attempting to leave this team. Please try again later.',
          variant: 'destructive',
          duration: 10_000,
        });
      },
    },
  );

  return (
    <Dialog open={open} onOpenChange={(value) => !isLeavingTeam && setOpen(value)}>
      <DialogTrigger asChild>{trigger ?? <Button variant="destructive">Leave team</Button>}</DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription className={classes.spaced}>You are about to leave the following team.</DialogDescription>
        </DialogHeader>

        <Alert variant="neutral" padding="tight">
          <AvatarWithText
            avatarClass={classes.avatarLarge}
            avatarSrc={formatAvatarUrl(teamAvatarImageId)}
            avatarFallback={teamName.slice(0, 1).toUpperCase()}
            primaryText={teamName}
            secondaryText={TEAM_MEMBER_ROLE_MAP[role]}
          />
        </Alert>

        <fieldset disabled={isLeavingTeam}>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>

            <Button
              type="submit"
              variant="destructive"
              loading={isLeavingTeam}
              onClick={async () => leaveTeam({ teamId })}
            >
              Leave
            </Button>
          </DialogFooter>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
};
