import type { Team, TeamEmail, TeamEmailVerification } from '@graffiti/db/types';
import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { extractInitials } from '@graffiti/lib/utils/recipient-formatter';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Button } from '@graffiti/ui/primitives/button';
import { ConfirmDialog } from '@graffiti/ui/primitives/confirm-dialog';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Paper, Text } from '@mantine/core';
import { useRouter } from '@void/react';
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
  const { toast } = useToast();
  const router = useRouter();

  const fate = useFateClient();

  const deleteTeamEmail = async () => {
    try {
      await unwrapMutation(
        fate.mutations.teamEmail.delete({
          input: {
            teamId: team.id,
          },
          view: TeamEmailIdView,
        }),
      );
    } catch {
      return 'Unable to remove team email at this time. Please try again.';
    }

    toast({
      title: 'Success',
      description: 'Team email has been removed',
      duration: 5000,
    });
  };

  const deleteTeamEmailVerification = async () => {
    try {
      await unwrapMutation(
        fate.mutations.teamEmail.deleteVerification({
          input: {
            teamId: team.id,
          },
          view: TeamIdView,
        }),
      );
    } catch {
      return 'Unable to remove email verification at this time. Please try again.';
    }

    toast({
      title: 'Success',
      description: 'Email verification has been removed',
      duration: 5000,
    });
  };

  const onRemove = async () => {
    if (teamEmail) {
      const error = await deleteTeamEmail();

      if (error) {
        return error;
      }
    }

    if (emailVerification) {
      const error = await deleteTeamEmailVerification();

      if (error) {
        return error;
      }
    }

    await router.refresh();
  };

  return (
    <ConfirmDialog
      trigger={trigger ?? <Button variant="destructive">Remove team email</Button>}
      title="Remove team email?"
      action="Remove"
      onConfirm={onRemove}
    >
      <p>
        This email will be removed from{' '}
        <Text span fw={600}>
          {teamName}
        </Text>
        .
      </p>

      <Paper withBorder radius="lg" p="sm">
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
      </Paper>
    </ConfirmDialog>
  );
};
