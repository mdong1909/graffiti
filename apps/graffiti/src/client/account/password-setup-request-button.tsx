import { ControlNote } from "@graffiti/ui/ControlNote";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Button, Stack } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import { match } from "ts-pattern";

import { useSession } from "~/client/auth/session";

import { usePasswordSetupRequest } from "./use-password-setup-request";

import classes from "../ui/form.module.css";

/**
 * Compact "send me a setup link" button that reports under itself, for settings
 * cards where the surrounding layout provides the explanation.
 */
export const PasswordSetupRequestButton = () => {
  const { user } = useSession();

  const { requestSetupLink, isPending, isSuccess, errorCode } = usePasswordSetupRequest();

  if (isSuccess) {
    return (
      <Stack gap={4} align="flex-end" className={classes.noShrink}>
        <Button variant="default" size="xs" disabled>
          <CheckIcon size={16} className={classes.buttonIcon} />
          Link sent
        </Button>

        <ControlNote tone="positive">
          We've sent a link to {user.email}. Follow it to set your password.
        </ControlNote>
      </Stack>
    );
  }

  return (
    <Stack gap={4} align="flex-end" className={classes.noShrink}>
      <LoadingButton
        variant="default"
        size="xs"
        loading={isPending}
        loadingLabel="Sending…"
        onClick={requestSetupLink}
      >
        Send setup link
      </LoadingButton>

      <ControlNote>
        {errorCode &&
          match(errorCode).otherwise(
            () => "We were unable to send the email. Please try again later.",
          )}
      </ControlNote>
    </Stack>
  );
};
