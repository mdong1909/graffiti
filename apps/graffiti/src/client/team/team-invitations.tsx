import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Notice } from "@graffiti/ui/Notice";
import { Group, Button } from "@mantine/core";
import { BellIcon, UserPlusIcon } from "@phosphor-icons/react";
import { AnimatePresence } from "framer-motion";
import { useState } from "react";
import { useRefetch, useView } from "react-fate";
import { usePageRequest } from "void-fate/react";

import { useSession } from "~/client/auth/session";
import { RefreshProvider, useRefresh } from "~/client/fate/refresh-context";
import { useAsyncAction } from "~/client/fate/use-async-action";
import { postTeamInviteAction } from "~/client/team/team-invite-action";
import { TeamInvitationsView, teamInvitationsRequest } from "~/client/team/views";
import { AnimateGenericFadeInOut } from "~/client/ui/animate-generic-fade-in-out";
import { AvatarWithText } from "~/client/ui/avatar-with-text";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import classes from "./team-invitations.module.css";

export const TeamInvitations = ({ className }: { className?: string }) => {
  const [isOpen, setIsOpen] = useState(false);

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
            <Notice
              tone="info"
              icon={BellIcon}
              className={className}
              action={
                <>
                  <DialogTrigger onOpen={() => setIsOpen(true)}>
                    <button type="button" className={classes.viewButton}>
                      View invites
                    </button>
                  </DialogTrigger>
                  <Dialog
                    opened={isOpen}
                    onClose={() => setIsOpen(false)}
                    icon={UserPlusIcon}
                    title="Pending invitations"
                    description={
                      <>
                        <span>
                          You have <strong>{data.length}</strong> pending{" "}
                          {data.length === 1 ? "invitation" : "invitations"}
                        </span>
                      </>
                    }
                  >
                    <FormSection>
                      <ul className={classes.list}>
                        {data.map((invitation) => (
                          <InvitationItem key={invitation.id} invitation={invitation} />
                        ))}
                      </ul>
                    </FormSection>
                  </Dialog>
                </>
              }
            >
              <span>
                You have <strong>{data.length}</strong> pending{" "}
                {data.length === 1 ? "invitation" : "invitations"}
              </span>
            </Notice>
          </AnimateGenericFadeInOut>
        )}
      </AnimatePresence>
    </RefreshProvider>
  );
};

type InvitationItemProps = {
  invitation: {
    token: string;
    team: {
      name: string;
      avatarImageId: string | null;
    };
  };
};

const InvitationItem = ({ invitation }: InvitationItemProps) => {
  const [error, setError] = useState<string | null>(null);

  return (
    <li>
      <div className={classes.invitation}>
        <AvatarWithText
          avatarSrc={formatAvatarUrl(invitation.team.avatarImageId)}
          className={classes.avatar}
          avatarFallback={invitation.team.name.slice(0, 1)}
          primaryText={<span className={classes.teamName}>{invitation.team.name}</span>}
          rightSideComponent={
            <Group gap="xs" wrap="nowrap" className={classes.actions}>
              <DeclineTeamInvitationButton token={invitation.token} onError={setError} />
              <AcceptTeamInvitationButton token={invitation.token} onError={setError} />
            </Group>
          }
        />

        {error && (
          <div className={classes.error}>
            <ControlNote>{error}</ControlNote>
          </div>
        )}
      </div>
    </li>
  );
};

type InvitationActionButtonProps = {
  token: string;
  onError: (message: string | null) => void;
};

const AcceptTeamInvitationButton = ({ token, onError }: InvitationActionButtonProps) => {
  const { refreshSession } = useSession();
  const refresh = useRefresh();

  const {
    mutateAsync: acceptTeamInvitation,
    isPending,
    isSuccess,
  } = useAsyncAction(
    async (input: { token: string }) => await postTeamInviteAction(input, "accept"),
    {
      onSuccess: async () => {
        await refreshSession();
        await refresh();
      },
      onError: () => onError("Unable to join this team at this time."),
    },
  );

  return (
    <Button
      onClick={async () => {
        onError(null);
        await acceptTeamInvitation({ token });
      }}
      loading={isPending}
      disabled={isPending || isSuccess}
    >
      Accept
    </Button>
  );
};

const DeclineTeamInvitationButton = ({ token, onError }: InvitationActionButtonProps) => {
  const { refreshSession } = useSession();
  const refresh = useRefresh();

  const {
    mutateAsync: declineTeamInvitation,
    isPending,
    isSuccess,
  } = useAsyncAction(
    async (input: { token: string }) => await postTeamInviteAction(input, "decline"),
    {
      onSuccess: async () => {
        await refreshSession();
        await refresh();
      },
      onError: () => onError("Unable to decline this invitation at this time."),
    },
  );

  return (
    <Button
      onClick={async () => {
        onError(null);
        await declineTeamInvitation({ token });
      }}
      loading={isPending}
      disabled={isPending || isSuccess}
      variant="subtle"
      color="gray"
    >
      Decline
    </Button>
  );
};
