import { useSession } from "@graffiti/lib/client-only/providers/session";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { Stack } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import { match } from "ts-pattern";

import { usePasswordSetupRequest } from "../../../src/client/use-password-setup-request";

import classes from "./form.module.css";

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
        <Button variant="outline" disabled>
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
      <Button variant="outline" loading={isPending} onClick={requestSetupLink}>
        Send setup link
      </Button>

      <ControlNote>
        {errorCode &&
          match(errorCode).otherwise(
            () => "We were unable to send the email. Please try again later.",
          )}
      </ControlNote>
    </Stack>
  );
};
