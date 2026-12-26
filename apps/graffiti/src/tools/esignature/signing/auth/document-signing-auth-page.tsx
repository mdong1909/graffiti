import { formatPath } from "@graffiti/shared/constants/app.ts";
import { StatusPage } from "@graffiti/shell/layouts/StatusPage.tsx";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Stack } from "@mantine/core";
import { LockSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { auth } from "void/client";

export type DocumentSigningAuthPageViewProps = {
  reason: "SIGN_IN" | "WRONG_ACCOUNT";
};

/**
 * In place of a document whose signer has an account. It names nobody: whoever opened the link may not be them.
 */
export const DocumentSigningAuthPageView = ({ reason }: DocumentSigningAuthPageViewProps) => {
  const [isLeaving, setIsLeaving] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const isWrongAccount = reason === "WRONG_ACCOUNT";

  const goToSignIn = async () => {
    setIsLeaving(true);
    setSignOutError(null);

    try {
      if (isWrongAccount) {
        await auth.signOut();
      }

      window.location.assign(
        formatPath(`/signin?returnTo=${encodeURIComponent(window.location.pathname)}`),
      );
    } catch {
      setSignOutError("We were unable to sign you out. Please try again.");
      setIsLeaving(false);
    }
  };

  return (
    <StatusPage
      icon={LockSimpleIcon}
      color="yellow"
      title={isWrongAccount ? "This document is for someone else" : "Sign in to open this document"}
      actions={
        <Stack gap={6} align="center">
          <LoadingButton
            type="button"
            size="xs"
            onClick={goToSignIn}
            loading={isLeaving}
            loadingLabel="Opening sign-in…"
          >
            {isWrongAccount ? "Use another account" : "Sign in"}
          </LoadingButton>

          <ControlNote>{signOutError}</ControlNote>
        </Stack>
      }
    >
      {isWrongAccount ? (
        <p>
          The account you are signed in to can't open it. If you have another account, sign in with
          that one.
        </p>
      ) : (
        <p>Use the account of the person it was sent to.</p>
      )}

      <p>If you were invited but haven't joined yet, accept the invitation in your email first.</p>
    </StatusPage>
  );
};
