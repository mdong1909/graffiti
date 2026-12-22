import { useSession } from "@graffiti/lib/client-only/providers/session";
import { Button } from "@graffiti/ui/primitives/button";
import { Notice } from "@graffiti/ui/primitives/notice";
import { Box } from "@mantine/core";
import { match } from "ts-pattern";

import { usePasswordSetupRequest } from "../../../src/client/use-password-setup-request";

import classes from "./form.module.css";

export type PasswordSetupRequestProps = {
  className?: string;
};

/**
 * Inline "send me a setup link" control with its own sent/error states, for
 * contexts like dialogs where a note elsewhere would be missed.
 */
export const PasswordSetupRequest = ({ className }: PasswordSetupRequestProps) => {
  const { user } = useSession();

  const { requestSetupLink, isPending, isSuccess, errorCode } = usePasswordSetupRequest();

  if (isSuccess) {
    return (
      <Notice tone="neutral" title="Check your email" className={className}>
        <p>
          We've sent a link to {user.email}. Follow it to set your password, then sign in again to
          continue.
        </p>
      </Notice>
    );
  }

  return (
    <Box className={className}>
      {errorCode && (
        <Notice tone="danger" title="An error occurred" className={classes.spaceBelow}>
          {match(errorCode).otherwise(
            () => "We were unable to send the email. Please try again or contact support.",
          )}
        </Notice>
      )}

      <Button type="button" loading={isPending} onClick={requestSetupLink}>
        Send setup link
      </Button>
    </Box>
  );
};
