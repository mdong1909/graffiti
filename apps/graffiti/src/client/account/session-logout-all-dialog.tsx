import { logger } from "@graffiti/shared/utils/logger.ts";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { Button } from "@mantine/core";
import { SignOutIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { DialogTrigger } from "~/client/ui/dialog-trigger";

import { authClient } from "../auth/auth-client";

type SessionLogoutAllDialogProps = {
  onSuccess?: () => Promise<void>;
  disabled?: boolean;
};

export const SessionLogoutAllDialog = ({ onSuccess, disabled }: SessionLogoutAllDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);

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
    <>
      <DialogTrigger onOpen={() => setIsOpen(true)}>
        <Button variant="default" disabled={disabled}>
          Revoke all sessions
        </Button>
      </DialogTrigger>
      <ConfirmModal
        opened={isOpen}
        onClose={() => setIsOpen(false)}
        icon={SignOutIcon}
        title="Revoke all other sessions?"
        action="Revoke"
        loadingLabel="Revoking…"
        onConfirm={revokeOtherSessions}
      >
        This will sign you out of all other devices. You will need to sign in again on those devices
        to continue using your account.
      </ConfirmModal>
    </>
  );
};
