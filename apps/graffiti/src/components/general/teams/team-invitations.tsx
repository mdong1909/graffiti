import { TeamMemberInviteStatus } from '@graffiti/db/enums';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { AnimateGenericFadeInOut } from '@graffiti/ui/components/animate/animate-generic-fade-in-out';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Group } from '@mantine/core';
import { BellIcon } from '@phosphor-icons/react';
import { AnimatePresence } from 'framer-motion';
import { useRefetch, useView } from 'react-fate';
import { usePageRequest } from 'void-fate/react';
import { RefreshProvider, useRefresh } from '~/client/fate/refresh-context';
import { useAsyncAction } from '~/client/fate/use-async-action';
import { postTeamInviteAction } from '~/client/team/team-invite-action';
import { TeamInvitationsView, teamInvitationsRequest } from '~/client/team/views';

import classes from './team-invitations.module.css';

export const TeamInvitations = ({ className }: { className?: string }) => {
  const request = teamInvitationsRequest(TeamMemberInviteStatus.PENDING);

  const { teamInvitations: invitationsRef } = usePageRequest(request);
  const refetch = useRefetch(request);
  const invitations = useView(TeamInvitationsView, invitationsRef);

  const data = (invitations?.invitations.items ?? []).map(({ node }) => node);

  return (
    <RefreshProvider refresh={refetch}>
      <AnimatePresence>
        {data.length > 0 && (
          <AnimateGenericFadeInOut>
            <Alert variant="secondary" className={className}>
              <div className={classes.row}>
                <BellIcon size={20} className={classes.bell} />

                <AlertDescription className={classes.description}>
                  <span>
                    You have <strong>{data.length}</strong> pending {data.length === 1 ? 'invitation' : 'invitations'}
                  </span>
                </AlertDescription>

                <Dialog>
                  <DialogTrigger asChild>
                    <button type="button" className={classes.viewButton}>
                      View invites
                    </button>
                  </DialogTrigger>

                  <DialogContent position="center">
                    <DialogHeader>
                      <DialogTitle>Pending invitations</DialogTitle>

                      <DialogDescription className={classes.dialogDescription}>
                        <span>
                          You have <strong>{data.length}</strong> pending{' '}
                          {data.length === 1 ? 'invitation' : 'invitations'}
                        </span>
                      </DialogDescription>
                    </DialogHeader>

                    <ul className={classes.list}>
                      {data.map((invitation) => (
                        <li key={invitation.id}>
                          <Alert variant="neutral" className={classes.invitation}>
                            <AvatarWithText
                              avatarSrc={formatAvatarUrl(invitation.team.avatarImageId)}
                              className={classes.avatar}
                              avatarFallback={invitation.team.name.slice(0, 1)}
                              primaryText={<span className={classes.teamName}>{invitation.team.name}</span>}
                              secondaryText={`/t/${invitation.team.url}`}
                              rightSideComponent={
                                <Group gap="xs" wrap="nowrap" className={classes.actions}>
                                  <DeclineTeamInvitationButton token={invitation.token} />
                                  <AcceptTeamInvitationButton token={invitation.token} />
                                </Group>
                              }
                            />
                          </Alert>
                        </li>
                      ))}
                    </ul>
                  </DialogContent>
                </Dialog>
              </div>
            </Alert>
          </AnimateGenericFadeInOut>
        )}
      </AnimatePresence>
    </RefreshProvider>
  );
};

const AcceptTeamInvitationButton = ({ token }: { token: string }) => {
  const { toast } = useToast();
  const { refreshSession } = useSession();
  const refresh = useRefresh();

  const {
    mutateAsync: acceptTeamInvitation,
    isPending,
    isSuccess,
  } = useAsyncAction(async (input: { token: string }) => await postTeamInviteAction(input, 'accept'), {
    onSuccess: async () => {
      await refreshSession();
      await refresh();

      toast({
        title: 'Success',
        description: 'Invitation accepted',
        duration: 5000,
      });
    },
    onError: () => {
      toast({
        title: 'Something went wrong',
        description: 'Unable to join this team at this time.',
        variant: 'destructive',
        duration: 10_000,
      });
    },
  });

  return (
    <Button onClick={async () => acceptTeamInvitation({ token })} loading={isPending} disabled={isPending || isSuccess}>
      Accept
    </Button>
  );
};

const DeclineTeamInvitationButton = ({ token }: { token: string }) => {
  const { toast } = useToast();
  const { refreshSession } = useSession();
  const refresh = useRefresh();

  const {
    mutateAsync: declineTeamInvitation,
    isPending,
    isSuccess,
  } = useAsyncAction(async (input: { token: string }) => await postTeamInviteAction(input, 'decline'), {
    onSuccess: async () => {
      await refreshSession();
      await refresh();

      toast({
        title: 'Success',
        description: 'Invitation declined',
        duration: 5000,
      });
    },
    onError: () => {
      toast({
        title: 'Something went wrong',
        description: 'Unable to decline this invitation at this time.',
        variant: 'destructive',
        duration: 10_000,
      });
    },
  });

  return (
    <Button
      onClick={async () => declineTeamInvitation({ token })}
      loading={isPending}
      disabled={isPending || isSuccess}
      variant="ghost"
    >
      Decline
    </Button>
  );
};
