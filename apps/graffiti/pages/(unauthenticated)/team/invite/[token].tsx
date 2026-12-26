import { ControlNote } from "@graffiti/ui/ControlNote";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Button, Group, Text } from "@mantine/core";
import { Link } from "@void/react";
import { useState } from "react";

import { AuthMessage } from "~/client/auth/auth-message";
import { RegisterFromInvite } from "~/client/auth/register-from-invite";
import type { InviteProviders } from "~/client/auth/register-from-invite";
import { useOptionalSession } from "~/client/auth/session";
import { useAsyncAction } from "~/client/fate/use-async-action";
import { postTeamInviteAction } from "~/client/team/team-invite-action";

import type { Props } from "./[token].server";

export default function AcceptInvitationPage(data: Props) {
  if (data.state === "InvalidLink") {
    return (
      <AuthMessage
        title="This invitation no longer works"
        action={
          <Button component={Link} href="/">
            Return
          </Button>
        }
      >
        <Text c="dimmed" size="sm">
          It has expired or been replaced by a newer one. Ask whoever invited you to send it again.
        </Text>
      </AuthMessage>
    );
  }

  if (data.state === "AlreadyAccepted") {
    return (
      <AuthMessage
        title="Invitation already accepted"
        action={
          <Button component={Link} href="/">
            Continue
          </Button>
        }
      >
        <Text c="dimmed" size="sm">
          You are already a member of <strong>{data.teamName}</strong>.
        </Text>
      </AuthMessage>
    );
  }

  if (data.state === "AlreadyDeclined") {
    return <InvitationDeclined teamName={data.teamName} />;
  }

  return (
    <PendingInvitation
      token={data.token}
      email={data.email}
      teamName={data.teamName}
      userExists={data.userExists}
      isSessionUserTheInvitedUser={data.isSessionUserTheInvitedUser}
      actionIsDecline={data.actionIsDecline}
      providers={data.providers}
    />
  );
}

type PendingInvitationProps = {
  token: string;
  email: string;
  teamName: string;
  userExists: boolean;
  isSessionUserTheInvitedUser: boolean;
  actionIsDecline: boolean;
  providers: InviteProviders;
};

type InvitationResult = "idle" | "accepted" | "declined";

const PendingInvitation = ({
  token,
  email,
  teamName,
  userExists,
  isSessionUserTheInvitedUser,
  actionIsDecline,
  providers,
}: PendingInvitationProps) => {
  const { refreshSession } = useOptionalSession();

  const [result, setResult] = useState<InvitationResult>("idle");
  const [hasAcceptFailed, setHasAcceptFailed] = useState(false);
  const [hasDeclineFailed, setHasDeclineFailed] = useState(false);

  const acceptInvitation = useAsyncAction(
    async (input: { token: string }) => await postTeamInviteAction(input, "accept"),
    {
      onSuccess: async () => {
        await refreshSession();

        setResult("accepted");
      },
      onError: () => {
        setHasAcceptFailed(true);
      },
    },
  );

  const declineInvitation = useAsyncAction(
    async (input: { token: string }) => await postTeamInviteAction(input, "decline"),
    {
      onSuccess: async () => {
        await refreshSession();

        setResult("declined");
      },
      onError: () => {
        setHasDeclineFailed(true);
      },
    },
  );

  if (result === "accepted") {
    return (
      <AuthMessage
        title="Invitation accepted!"
        action={
          isSessionUserTheInvitedUser ? (
            <Button component={Link} href="/">
              Continue
            </Button>
          ) : (
            <Button component={Link} href={`/signin#email=${encodeURIComponent(email)}`}>
              Continue to login
            </Button>
          )
        }
      >
        <Text c="dimmed" size="sm">
          You have joined <strong>{teamName}</strong>.
        </Text>
      </AuthMessage>
    );
  }

  if (result === "declined") {
    return <InvitationDeclined teamName={teamName} />;
  }

  if (!actionIsDecline && !userExists) {
    return (
      <RegisterFromInvite
        token={token}
        email={email}
        teamName={teamName}
        providers={providers}
        isDeclining={declineInvitation.isPending}
        hasDeclineFailed={hasDeclineFailed}
        onDecline={async () => {
          setHasDeclineFailed(false);
          await declineInvitation.mutateAsync({ token });
        }}
      />
    );
  }

  const isPending = acceptInvitation.isPending || declineInvitation.isPending;

  return (
    <AuthMessage
      title="Estate invitation"
      action={
        <Group gap="md">
          <LoadingButton
            color="red"
            onClick={async () => {
              setHasDeclineFailed(false);
              await declineInvitation.mutateAsync({ token });
            }}
            loading={declineInvitation.isPending}
            loadingLabel="Declining…"
            disabled={isPending}
          >
            Decline
          </LoadingButton>

          {!actionIsDecline && (
            <LoadingButton
              onClick={async () => acceptInvitation.mutateAsync({ token })}
              loading={acceptInvitation.isPending}
              loadingLabel="Accepting…"
              disabled={isPending}
            >
              Accept
            </LoadingButton>
          )}
        </Group>
      }
    >
      <Text c="dimmed" size="sm">
        You have been invited to join <strong>{teamName}</strong> on Graffiti.
      </Text>

      {hasAcceptFailed && (
        <Text c="red" size="sm">
          We were unable to add you to <strong>{teamName}</strong> at this time. Please try again
          later, or contact whoever invited you.
        </Text>
      )}

      <ControlNote>
        {hasDeclineFailed && "Unable to decline this invitation at this time."}
      </ControlNote>
    </AuthMessage>
  );
};

const InvitationDeclined = ({ teamName }: { teamName: string }) => {
  return (
    <AuthMessage title="Invitation declined">
      <Text c="dimmed" size="sm">
        You have declined the invitation to join <strong>{teamName}</strong>.
      </Text>
    </AuthMessage>
  );
};
