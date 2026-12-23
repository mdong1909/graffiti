import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Notice } from "@graffiti/ui/Notice";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { Button, Stack, TextInput } from "@mantine/core";
import { ShieldSlashIcon } from "@phosphor-icons/react";
import { useState, useTransition } from "react";
import { useFateClient } from "react-fate";
import { match } from "ts-pattern";

import { AdminUserView } from "~/client/admin/users-views";
import type { TAdminUser } from "~/client/admin/users-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import classes from "../ui/dialogs.module.css";

export type AdminUserResetTwoFactorDialogProps = {
  className?: string;
  user: TAdminUser;
};

export const AdminUserResetTwoFactorDialog = ({
  className,
  user,
}: AdminUserResetTwoFactorDialogProps) => {
  const [email, setEmail] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fate = useFateClient();
  const [isResettingTwoFactor, startTransition] = useTransition();

  const onResetTwoFactor = async () => {
    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.adminUser.resetTwoFactor({
          input: {
            userId: user.id,
          },
          view: AdminUserView,
        }),
      );

      setIsOpen(false);
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = match(error.code)
        .with(AppErrorCode.NOT_FOUND, () => "User not found.")
        .with(
          AppErrorCode.UNAUTHORIZED,
          () => "You are not authorized to reset two factor authentcation for this user.",
        )
        .otherwise(
          () => "An error occurred while resetting two factor authentication for the user.",
        );

      setError(errorMessage);
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    setIsOpen(newOpen);

    if (!newOpen) {
      setEmail("");
      setError(null);
    }
  };

  return (
    <div className={className}>
      <SettingsRow
        tone="danger"
        label="Reset Two Factor Authentication"
        actions={
          <>
            <DialogTrigger onOpen={() => handleOpenChange(true)}>
              <Button color="red">Reset 2FA</Button>
            </DialogTrigger>
            <Dialog
              opened={isOpen}
              onClose={() => handleOpenChange(false)}
              icon={ShieldSlashIcon}
              title="Reset Two Factor Authentication"
              error={error}
              footer={
                <>
                  <Button variant="default" onClick={() => handleOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button
                    color="red"
                    onClick={() => startTransition(onResetTwoFactor)}
                    loading={isResettingTwoFactor}
                    disabled={email !== user.email}
                  >
                    Reset 2FA
                  </Button>
                </>
              }
            >
              <FormSection>
                <Stack gap="md">
                  <Notice tone="danger" className={classes.dangerSelection}>
                    This action is irreversible. Please ensure you have informed the user before
                    proceeding.
                  </Notice>
                  <TextInput
                    type="email"
                    label={
                      <>
                        To confirm, please enter the accounts email address <br />({user.email}).
                      </>
                    }
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </Stack>
              </FormSection>
            </Dialog>
          </>
        }
        description={
          <>
            Reset the users two factor authentication. This action is irreversible and will disable
            two factor authentication for the user.
          </>
        }
      />
    </div>
  );
};
