import { formatPath } from "@graffiti/shared/constants/app.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { StatusPage } from "@graffiti/ui/primitives/centered-page";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { Stack } from "@mantine/core";
import { LockSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { auth } from "void/client";

export type DocumentSigningAuthPageViewProps = {
  email?: string;
  emailHasAccount?: boolean;
};

export const DocumentSigningAuthPageView = ({
  email,
  emailHasAccount,
}: DocumentSigningAuthPageViewProps) => {
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const handleChangeAccount = async (email?: string) => {
    try {
      setIsSigningOut(true);
      setSignOutError(null);

      const redirectPath = formatPath(email ? `/signin#email=${email}` : "/signin");

      await auth.signOut();

      window.location.assign(redirectPath);
    } catch {
      setSignOutError("We were unable to log you out at this time.");
    }

    setIsSigningOut(false);
  };

  return (
    <StatusPage
      icon={LockSimpleIcon}
      color="yellow"
      title="Authentication required"
      actions={
        <Stack gap={6} align="center">
          <Button
            type="button"
            size="sm"
            onClick={async () => handleChangeAccount(email)}
            loading={isSigningOut}
          >
            Login
          </Button>

          <ControlNote>{signOutError}</ControlNote>
        </Stack>
      }
    >
      <p>
        {email ? (
          <>
            You need to be logged in as <strong>{email}</strong> to view this page.
          </>
        ) : (
          <>You need to be logged in to view this page.</>
        )}
      </p>

      {emailHasAccount === false && (
        <p>
          There is no account with this email. Please ask the person who sent you the document to
          invite you.
        </p>
      )}
    </StatusPage>
  );
};
