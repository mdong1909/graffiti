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
import { AnimatePresence } from 'framer-motion';
import { BellIcon } from 'lucide-react';
import { useRefetch, useView } from 'react-fate';
import { usePageRequest } from 'void-fate/react';
import { RefreshProvider, useRefresh } from '~/client/fate/refresh-context';
import { useAsyncAction } from '~/client/fate/use-async-action';
import { postTeamInviteAction } from '~/client/team/team-invite-action';
import { TeamInvitationsView, teamInvitationsRequest } from '~/client/team/views';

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
              <div className="flex h-full flex-row items-center p-2">
                <BellIcon className="mr-4 h-5 w-5 text-blue-800" />

                <AlertDescription className="mr-2">
                  <span>
                    You have <strong>{data.length}</strong> pending {data.length === 1 ? 'invitation' : 'invitations'}
                  </span>
                </AlertDescription>

                <Dialog>
                  <DialogTrigger asChild>
                    <button type="button" className="ml-auto font-medium text-blue-700 text-sm hover:text-blue-600">
                      View invites
                    </button>
                  </DialogTrigger>

                  <DialogContent position="center">
                    <DialogHeader>
                      <DialogTitle>Pending invitations</DialogTitle>

                      <DialogDescription className="mt-4">
                        <span>
                          You have <strong>{data.length}</strong> pending{' '}
                          {data.length === 1 ? 'invitation' : 'invitations'}
                        </span>
                      </DialogDescription>
                    </DialogHeader>

                    <ul className="-mx-6 -mb-6 max-h-[80vh] divide-y overflow-auto px-6 pb-6 xl:max-h-[70vh]">
                      {data.map((invitation) => (
                        <li key={invitation.id}>
                          <Alert variant="neutral" className="p-0 px-4">
                            <AvatarWithText
                              avatarSrc={formatAvatarUrl(invitation.team.avatarImageId)}
                              className="w-full max-w-none py-4"
                              avatarFallback={invitation.team.name.slice(0, 1)}
                              primaryText={
                                <span className="font-semibold text-foreground/80">{invitation.team.name}</span>
                              }
                              secondaryText={`/t/${invitation.team.url}`}
                              rightSideComponent={
                                <div className="ml-auto space-x-2">
                                  <DeclineTeamInvitationButton token={invitation.token} />
                                  <AcceptTeamInvitationButton token={invitation.token} />
                                </div>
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
