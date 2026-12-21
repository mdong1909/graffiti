import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { Button } from '@graffiti/ui/primitives/button';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Link } from '@void/react';
import { useState } from 'react';

import { postAppRoute } from '~/client/post-app-route';

import type { Props } from './[token].server';

export default function VerifyTeamEmailPage(data: Props) {
  if (data.state === 'InvalidLink') {
    return (
      <div className="w-screen max-w-lg px-4">
        <div className="w-full">
          <h1 className="font-semibold text-4xl">Invalid link</h1>

          <p className="mt-2 mb-4 text-muted-foreground text-sm">
            This link is invalid or has expired. Please contact your team to resend a verification.
          </p>

          <Button asChild>
            <Link href="/">Return</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (data.state === 'AlreadyCompleted') {
    return (
      <div className="w-screen max-w-lg px-4">
        <div className="w-full">
          <h1 className="font-semibold text-4xl">Team email already verified!</h1>

          <p className="mt-2 mb-4 text-muted-foreground text-sm">
            You have already verified your email address for <strong>{data.teamName}</strong>.
          </p>

          <Button asChild>
            <Link href="/">Continue</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <PendingTeamEmailVerification token={data.token} email={data.email} teamName={data.teamName} />;
}

type PendingTeamEmailVerificationProps = {
  token: string;
  email: string;
  teamName: string;
};

const PendingTeamEmailVerification = ({ token, email, teamName }: PendingTeamEmailVerificationProps) => {
  const { toast } = useToast();

  const [isVerified, setIsVerified] = useState(false);

  const [isPending, setIsPending] = useState(false);

  const completeTeamEmailVerification = async () => {
    setIsPending(true);

    try {
      await postAppRoute('/api/team-email/verify', {
        token,
      });

      setIsVerified(true);
    } catch (error_) {
      const error = AppError.parseError(error_);

      if (error.code === AppErrorCode.ALREADY_EXISTS) {
        toast({
          title: 'Email already in use',
          description: 'This email is already being used as a team email. Please contact your team for assistance.',
          variant: 'destructive',
          duration: 10_000,
        });

        return;
      }

      toast({
        title: 'Something went wrong',
        description: 'We were unable to verify this email at this time. Please try again later.',
        variant: 'destructive',
        duration: 10_000,
      });
    } finally {
      setIsPending(false);
    }
  };

  if (isVerified) {
    return (
      <div className="w-screen max-w-lg px-4">
        <div className="w-full">
          <h1 className="font-semibold text-4xl">Team email verified!</h1>

          <p className="mt-2 mb-4 text-muted-foreground text-sm">
            You have verified your email address for <strong>{teamName}</strong>.
          </p>

          <Button asChild>
            <Link href="/">Continue</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-screen max-w-lg px-4">
      <div className="w-full">
        <h1 className="font-semibold text-4xl">Verify team email</h1>

        <p className="mt-2 text-muted-foreground text-sm">
          <strong>{teamName}</strong> would like to use <strong>{email}</strong> as their team email.
        </p>

        <p className="mt-2 text-muted-foreground text-sm">
          They will be able to view documents associated with this email.
        </p>

        <p className="mt-2 mb-4 text-muted-foreground text-sm">Do not proceed if you are unsure about this request.</p>

        <Button loading={isPending} onClick={completeTeamEmailVerification}>
          Verify email
        </Button>
      </div>
    </div>
  );
};
