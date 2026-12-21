import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { Button } from '@graffiti/ui/primitives/button';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Link } from '@void/react';
import { useState } from 'react';

import { useAsyncAction } from '~/client/fate/use-async-action';
import { postOrganisationInviteAction } from '~/client/organisation/organisation-invite-action';
import type { Props } from './[token].server';

export default function AcceptInvitationPage(data: Props) {
  if (data.state === 'InvalidLink') {
    return (
      <div className="w-screen max-w-lg px-4">
        <div className="w-full">
          <h1 className="font-semibold text-4xl">Invalid token</h1>

          <p className="mt-2 mb-4 text-muted-foreground text-sm">
            This token is invalid or has expired. Please contact your team for a new invitation.
          </p>

          <Button asChild>
            <Link href="/">Return</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (data.state === 'AlreadyAccepted') {
    return (
      <div className="w-screen max-w-lg px-4">
        <div className="w-full">
          <h1 className="font-semibold text-4xl">Invitation already accepted</h1>

          <p className="mt-2 mb-4 text-muted-foreground text-sm">
            You are already a member of <strong>{data.organisationName}</strong>.
          </p>

          <Button asChild>
            <Link href="/">Continue</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (data.state === 'AlreadyDeclined') {
    return <InvitationDeclined organisationName={data.organisationName} />;
  }

  return (
    <PendingInvitation
      token={data.token}
      email={data.email}
      organisationName={data.organisationName}
      userExists={data.userExists}
      isSessionUserTheInvitedUser={data.isSessionUserTheInvitedUser}
      actionIsDecline={data.actionIsDecline}
    />
  );
}

type PendingInvitationProps = {
  token: string;
  email: string;
  organisationName: string;
  userExists: boolean;
  isSessionUserTheInvitedUser: boolean;
  actionIsDecline: boolean;
};

type InvitationResult = 'idle' | 'accepted' | 'declined';

const PendingInvitation = ({
  token,
  email,
  organisationName,
  userExists,
  isSessionUserTheInvitedUser,
  actionIsDecline,
}: PendingInvitationProps) => {
  const { toast } = useToast();
  const { refreshSession } = useOptionalSession();

  const [result, setResult] = useState<InvitationResult>('idle');
  const [hasAcceptFailed, setHasAcceptFailed] = useState(false);

  const acceptInvitation = useAsyncAction(
    async (input: { token: string }) => await postOrganisationInviteAction(input, 'accept'),
    {
      onSuccess: async () => {
        await refreshSession();

        setResult('accepted');
      },
      onError: () => {
        setHasAcceptFailed(true);
      },
    },
  );

  const declineInvitation = useAsyncAction(
    async (input: { token: string }) => await postOrganisationInviteAction(input, 'decline'),
    {
      onSuccess: async () => {
        await refreshSession();

        setResult('declined');
      },
      onError: () => {
        toast({
          title: 'Something went wrong',
          description: 'Unable to decline this invitation at this time.',
          variant: 'destructive',
          duration: 10_000,
        });
      },
    },
  );

  if (result === 'accepted') {
    return (
      <div className="w-screen max-w-lg px-4">
        <div className="w-full">
          <h1 className="font-semibold text-4xl">Invitation accepted!</h1>

          <p className="mt-2 mb-4 text-muted-foreground text-sm">
            You have accepted an invitation from <strong>{organisationName}</strong> to join their organisation.
          </p>

          {isSessionUserTheInvitedUser ? (
            <Button asChild>
              <Link href="/">Continue</Link>
            </Button>
          ) : (
            <Button asChild>
              <Link href={`/signin#email=${encodeURIComponent(email)}`}>Continue to login</Link>
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (result === 'declined') {
    return <InvitationDeclined organisationName={organisationName} />;
  }

  // Accepting requires an account (acceptance keys off the invited email).
  // Declining does not, so we only gate account creation on the accept flow.
  if (!actionIsDecline && !userExists) {
    return (
      <div className="w-screen max-w-lg px-4">
        <div className="w-full">
          <h1 className="font-semibold text-4xl">Organisation invitation</h1>

          <p className="mt-2 text-muted-foreground text-sm">
            You have been invited by <strong>{organisationName}</strong> to join their organisation.
          </p>

          <p className="mt-1 mb-4 text-muted-foreground text-sm">
            To accept this invitation you must create an account.
          </p>

          <Button asChild>
            <Link href={`/signup#email=${encodeURIComponent(email)}`}>Create account</Link>
          </Button>
        </div>
      </div>
    );
  }

  const isPending = acceptInvitation.isPending || declineInvitation.isPending;

  return (
    <div className="w-screen max-w-lg px-4">
      <div className="w-full">
        <h1 className="font-semibold text-4xl">Organisation invitation</h1>

        <p className="mt-2 mb-4 text-muted-foreground text-sm">
          You have been invited to join <strong>{organisationName}</strong> on Graffiti.
        </p>

        {hasAcceptFailed && (
          <p className="mt-2 mb-4 text-destructive text-sm">
            We were unable to add you to <strong>{organisationName}</strong> at this time. Please try again later, or
            contact the organisation administrator.
          </p>
        )}

        <div className="flex items-center gap-x-4">
          <Button
            variant="destructive"
            onClick={async () => declineInvitation.mutateAsync({ token })}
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
        </div>
      </div>
    </div>
  );
};

const InvitationDeclined = ({ organisationName }: { organisationName: string }) => {
  return (
    <div className="w-screen max-w-lg px-4">
      <div className="w-full">
        <h1 className="font-semibold text-4xl">Invitation declined</h1>

        <p className="mt-2 mb-4 text-muted-foreground text-sm">
          You have declined the invitation from <strong>{organisationName}</strong> to join their organisation.
        </p>
      </div>
    </div>
  );
};
