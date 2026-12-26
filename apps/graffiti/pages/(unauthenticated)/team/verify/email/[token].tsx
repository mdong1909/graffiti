import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Text, Button } from "@mantine/core";
import { Link } from "@void/react";
import { useState } from "react";

import { AuthMessage } from "~/client/auth/auth-message";
import { postAppRoute } from "~/client/team/post-app-route";

import type { Props } from "./[token].server";

export default function VerifyTeamEmailPage(data: Props) {
  if (data.state === "InvalidLink") {
    return (
      <AuthMessage
        title="Invalid link"
        action={
          <Button component={Link} href="/">
            Return
          </Button>
        }
      >
        <Text c="dimmed" size="sm">
          This link is invalid or has expired. Please ask the estate’s admins to send it again.
        </Text>
      </AuthMessage>
    );
  }

  if (data.state === "AlreadyCompleted") {
    return (
      <AuthMessage
        title="Estate email already verified!"
        action={
          <Button component={Link} href="/">
            Continue
          </Button>
        }
      >
        <Text c="dimmed" size="sm">
          You have already verified your email address for <strong>{data.teamName}</strong>.
        </Text>
      </AuthMessage>
    );
  }

  return (
    <PendingTeamEmailVerification token={data.token} email={data.email} teamName={data.teamName} />
  );
}

type PendingTeamEmailVerificationProps = {
  token: string;
  email: string;
  teamName: string;
};

const PendingTeamEmailVerification = ({
  token,
  email,
  teamName,
}: PendingTeamEmailVerificationProps) => {
  const [isVerified, setIsVerified] = useState(false);

  const [isPending, setIsPending] = useState(false);

  const [verifyError, setVerifyError] = useState<string | null>(null);

  const completeTeamEmailVerification = async () => {
    setIsPending(true);
    setVerifyError(null);

    try {
      await postAppRoute("/api/team-email/verify", {
        token,
      });

      setIsVerified(true);
    } catch (error_) {
      const error = AppError.parseError(error_);

      if (error.code === AppErrorCode.ALREADY_EXISTS) {
        setVerifyError(
          "This email is already being used as an estate email. Please contact the estate’s admins.",
        );

        return;
      }

      setVerifyError("We were unable to verify this email at this time. Please try again later.");
    } finally {
      setIsPending(false);
    }
  };

  if (isVerified) {
    return (
      <AuthMessage
        title="Estate email verified!"
        action={
          <Button component={Link} href="/">
            Continue
          </Button>
        }
      >
        <Text c="dimmed" size="sm">
          You have verified your email address for <strong>{teamName}</strong>.
        </Text>
      </AuthMessage>
    );
  }

  return (
    <AuthMessage
      title="Verify estate email"
      action={
        <LoadingButton
          loading={isPending}
          loadingLabel="Verifying…"
          onClick={completeTeamEmailVerification}
        >
          Verify email
        </LoadingButton>
      }
    >
      <Text c="dimmed" size="sm">
        <strong>{teamName}</strong> would like to use <strong>{email}</strong> as its estate email.
      </Text>

      <Text c="dimmed" size="sm">
        They will be able to view documents associated with this email.
      </Text>

      <Text c="dimmed" size="sm">
        Do not proceed if you are unsure about this request.
      </Text>

      <ControlNote>{verifyError}</ControlNote>
    </AuthMessage>
  );
};
