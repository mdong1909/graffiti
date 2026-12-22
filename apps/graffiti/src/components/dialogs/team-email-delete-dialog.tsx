import type { Team, TeamEmail, TeamEmailVerification } from '@graffiti/db/types';
import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { extractInitials } from '@graffiti/lib/utils/recipient-formatter';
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
import { Text } from '@mantine/core';
import { useRouter } from '@void/react';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { TeamEmailIdView, TeamIdView } from '~/client/team/views';
import classes from './dialogs.module.css';

export type TeamEmailDeleteDialogProps = {
  trigger?: React.ReactNode;
  teamName: string;
  team: Pick<Team, 'id' | 'avatarImageId' | 'name'>;
  teamEmail: Pick<TeamEmail, 'email' | 'name'> | null;
  emailVerification: Pick<TeamEmailVerification, 'email' | 'name' | 'expiresAt'> | null;
};

export const TeamEmailDeleteDialog = ({
  trigger,
  teamName,
  team,
  teamEmail,
  emailVerification,
}: TeamEmailDeleteDialogProps) => {
  const [open, setOpen] = useState(false);

  const { toast } = useToast();
  const router = useRouter();

  const fate = useFateClient();
  const [isDeletingTeamEmail, setIsDeletingTeamEmail] = useState(false);
  const [isDeletingTeamEmailVerification, setIsDeletingTeamEmailVerification] = useState(false);

  const deleteTeamEmail = async () => {
    setIsDeletingTeamEmail(true);

    try {
      await unwrapMutation(
        fate.mutations.teamEmail.delete({
          input: {
            teamId: team.id,
          },
          view: TeamEmailIdView,
        }),
      );

      toast({
        title: 'Success',
        description: 'Team email has been removed',
        duration: 5000,
      });

      return true;
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'Unable to remove team email at this time. Please try again.',
        variant: 'destructive',
        duration: 10_000,
      });

      return false;
    } finally {
      setIsDeletingTeamEmail(false);
    }
  };

  const deleteTeamEmailVerification = async () => {
    setIsDeletingTeamEmailVerification(true);

    try {
      await unwrapMutation(
        fate.mutations.teamEmail.deleteVerification({
          input: {
            teamId: team.id,
          },
          view: TeamIdView,
        }),
      );

      toast({
        title: 'Success',
        description: 'Email verification has been removed',
        duration: 5000,
      });

      return true;
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'Unable to remove email verification at this time. Please try again.',
        variant: 'destructive',
        duration: 10_000,
      });

      return false;
    } finally {
      setIsDeletingTeamEmailVerification(false);
    }
  };

  const onRemove = async () => {
    if (teamEmail && !(await deleteTeamEmail())) {
      return;
    }

    if (emailVerification && !(await deleteTeamEmailVerification())) {
      return;
    }

    await router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={(value) => setOpen(value)}>
      <DialogTrigger asChild>{trigger ?? <Button variant="destructive">Remove team email</Button>}</DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription className={classes.spaced}>
            You are about to delete the following team email from{' '}
            <Text span fw={600}>
              {teamName}
            </Text>
            .
          </DialogDescription>
        </DialogHeader>

        <Alert variant="neutral" padding="tight">
          <AvatarWithText
            avatarClass={classes.avatarLarge}
            avatarSrc={formatAvatarUrl(team.avatarImageId)}
            avatarFallback={extractInitials((teamEmail?.name || emailVerification?.name) ?? '')}
            primaryText={
              <Text span fw={600} size="sm">
                {teamEmail?.name || emailVerification?.name}
              </Text>
            }
            secondaryText={
              <Text span size="sm">
                {teamEmail?.email || emailVerification?.email}
              </Text>
            }
          />
        </Alert>

        <fieldset disabled={isDeletingTeamEmail || isDeletingTeamEmailVerification}>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>

            <Button
              type="submit"
              variant="destructive"
              loading={isDeletingTeamEmail || isDeletingTeamEmailVerification}
              onClick={async () => onRemove()}
            >
              Remove
            </Button>
          </DialogFooter>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
};
