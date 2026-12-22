import type { TeamMemberRole } from '@graffiti/db/enums';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { TEAM_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/teams-translations';
import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Button } from '@graffiti/ui/primitives/button';
import { ConfirmDialog } from '@graffiti/ui/primitives/confirm-dialog';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Paper } from '@mantine/core';
import { SignOutIcon } from '@phosphor-icons/react';
import { useFateClient } from 'react-fate';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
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
  const { toast } = useToast();

  const fate = useFateClient();
  const { refreshSession } = useSession();

  const leaveTeam = async () => {
    try {
      await unwrapMutation(
        fate.mutations.team.leave({
          input: {
            teamId,
          },
          view: TeamIdView,
        }),
      );
    } catch {
      return 'We encountered an unknown error while attempting to leave this team. Please try again later.';
    }

    onLeft?.();

    await refreshSession();

    toast({
      title: 'Success',
      description: 'You have successfully left this team.',
      duration: 5000,
    });
  };

  return (
    <ConfirmDialog
      trigger={trigger ?? <Button variant="destructive">Leave team</Button>}
      icon={SignOutIcon}
      title="Leave team?"
      action="Leave"
      onConfirm={leaveTeam}
    >
      <p>You are about to leave the following team.</p>

      <Paper withBorder radius="lg" p="sm">
        <AvatarWithText
          avatarClass={classes.avatarLarge}
          avatarSrc={formatAvatarUrl(teamAvatarImageId)}
          avatarFallback={teamName.slice(0, 1).toUpperCase()}
          primaryText={teamName}
          secondaryText={TEAM_MEMBER_ROLE_MAP[role]}
        />
      </Paper>
    </ConfirmDialog>
  );
};
