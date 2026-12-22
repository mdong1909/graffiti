import { useOptionalSession } from "@graffiti/lib/client-only/providers/session";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { Group, Text } from "@mantine/core";
import { Link } from "@void/react";
import { useState } from "react";

import { useAsyncAction } from "~/client/fate/use-async-action";
import { postTeamInviteAction } from "~/client/team/team-invite-action";
import { AuthMessage } from "~/components/pages/unauthenticated/auth-message";

import type { Props } from "./[token].server";

export default function AcceptInvitationPage(data: Props) {
  if (data.state === "InvalidLink") {
    return (
      <AuthMessage
        title="Invalid token"
        action={
          <Button asChild>
            <Link href="/">Return</Link>
          </Button>
        }
      >
        <Text c="dimmed" size="sm">
          This token is invalid or has expired. Please contact your team for a new invitation.
        </Text>
      </AuthMessage>
    );
  }

  if (data.state === "AlreadyAccepted") {
    return (
      <AuthMessage
        title="Invitation already accepted"
        action={
          <Button asChild>
            <Link href="/">Continue</Link>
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
};

type InvitationResult = "idle" | "accepted" | "declined";

const PendingInvitation = ({
  token,
  email,
  teamName,
  userExists,
  isSessionUserTheInvitedUser,
  actionIsDecline,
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
            <Button asChild>
              <Link href="/">Continue</Link>
            </Button>
          ) : (
            <Button asChild>
              <Link href={`/signin#email=${encodeURIComponent(email)}`}>Continue to login</Link>
            </Button>
          )
        }
      >
        <Text c="dimmed" size="sm">
          You have accepted an invitation from <strong>{teamName}</strong> to join their team.
        </Text>
      </AuthMessage>
    );
  }

  if (result === "declined") {
    return <InvitationDeclined teamName={teamName} />;
  }

  // Accepting requires an account (acceptance keys off the invited email).
  // Declining does not, so we only gate account creation on the accept flow.
  if (!actionIsDecline && !userExists) {
    return (
      <AuthMessage
        title="Team invitation"
        action={
          <Button asChild>
            <Link href={`/signup#email=${encodeURIComponent(email)}`}>Create account</Link>
          </Button>
        }
      >
        <Text c="dimmed" size="sm">
          You have been invited by <strong>{teamName}</strong> to join their team.
        </Text>

        <Text c="dimmed" size="sm">
          To accept this invitation you must create an account.
        </Text>
      </AuthMessage>
    );
  }

  const isPending = acceptInvitation.isPending || declineInvitation.isPending;

  return (
    <AuthMessage
      title="Team invitation"
      action={
        <Group gap="md">
          <Button
            variant="destructive"
            onClick={async () => {
              setHasDeclineFailed(false);
              await declineInvitation.mutateAsync({ token });
            }}
            loading={declineInvitation.isPending}
            disabled={isPending}
          >
            Decline
          </Button>

          {!actionIsDecline && (
            <Button
              onClick={async () => acceptInvitation.mutateAsync({ token })}
              loading={acceptInvitation.isPending}
              disabled={isPending}
            >
              Accept
            </Button>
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
          later, or contact the team administrator.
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
        You have declined the invitation from <strong>{teamName}</strong> to join their team.
      </Text>
    </AuthMessage>
  );
};
