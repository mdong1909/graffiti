import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Stack, TextInput } from "@mantine/core";
import { ShieldSlashIcon } from "@phosphor-icons/react";
import { useState, useTransition } from "react";
import { useFateClient } from "react-fate";
import { match } from "ts-pattern";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { AdminUserView } from "~/client/team/people-views";
import type { TAdminUser } from "~/client/team/people-views";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import classes from "../ui/dialogs.module.css";

export type PersonResetTwoFactorDialogProps = {
  user: TAdminUser;
};

export const PersonResetTwoFactorDialog = ({ user }: PersonResetTwoFactorDialogProps) => {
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
    <>
      <DialogTrigger onOpen={() => handleOpenChange(true)}>
        <Button variant="default" fullWidth>
          Reset two-factor sign-in
        </Button>
      </DialogTrigger>
      <Dialog
        opened={isOpen}
        onClose={() => handleOpenChange(false)}
        icon={ShieldSlashIcon}
        title="Reset two-factor sign-in"
        error={error}
        footer={
          <>
            <Button variant="default" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <LoadingButton
              color="red"
              onClick={() => startTransition(onResetTwoFactor)}
              loading={isResettingTwoFactor}
              loadingLabel="Resetting…"
              disabled={email !== user.email}
            >
              Reset 2FA
            </LoadingButton>
          </>
        }
      >
        <FormSection>
          <Stack gap="md">
            <Notice tone="danger" className={classes.dangerSelection}>
              This turns off two-factor sign-in for them and can’t be undone. Tell them before you
              do it.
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
  );
};
