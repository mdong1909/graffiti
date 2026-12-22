import { logger } from "@graffiti/shared/utils/logger.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ConfirmDialog } from "@graffiti/ui/primitives/confirm-dialog";
import { SignOutIcon } from "@phosphor-icons/react";

import { authClient } from "../../client/auth-client";

type SessionLogoutAllDialogProps = {
  onSuccess?: () => Promise<void>;
  disabled?: boolean;
};

export const SessionLogoutAllDialog = ({ onSuccess, disabled }: SessionLogoutAllDialogProps) => {
  const revokeOtherSessions = async () => {
    try {
      const { error } = await authClient.revokeOtherSessions();

      if (error) {
        throw new Error(error.message);
      }

      if (onSuccess) {
        await onSuccess();
      }
    } catch (error) {
      logger.error(error);

      return "Failed to sign out all sessions";
    }
  };

  return (
    <ConfirmDialog
      trigger={
        <Button variant="secondary" disabled={disabled}>
          Revoke all sessions
        </Button>
      }
      icon={SignOutIcon}
      title="Revoke all other sessions?"
      action="Revoke"
      onConfirm={revokeOtherSessions}
    >
      This will sign you out of all other devices. You will need to sign in again on those devices
      to continue using your account.
    </ConfirmDialog>
  );
};
