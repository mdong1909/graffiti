import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Button, Stack, TextInput } from "@mantine/core";
import { UserCheckIcon } from "@phosphor-icons/react";
import { useState, useTransition } from "react";
import { useFateClient } from "react-fate";
import { match } from "ts-pattern";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { AdminUserView } from "~/client/team/people-views";
import type { TAdminUser } from "~/client/team/people-views";
import { notifyTeamDataChanged } from "~/client/team/team-data-changed";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

export type PersonEnableDialogProps = {
  userToEnable: TAdminUser;
};

export const PersonEnableDialog = ({ userToEnable }: PersonEnableDialogProps) => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const fate = useFateClient();
  const [isEnablingUser, startTransition] = useTransition();

  const onEnableAccount = async () => {
    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.adminUser.enable({
          input: {
            id: userToEnable.id,
          },
          view: AdminUserView,
        }),
      );

      void notifyTeamDataChanged();
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = match(error.code)
        .with(AppErrorCode.NOT_FOUND, () => "User not found.")
        .with(AppErrorCode.UNAUTHORIZED, () => "You are not authorized to enable this user.")
        .otherwise(() => error.userMessage ?? "An error occurred while enabling the user.");

      setError(errorMessage);
    }
  };

  const changeOpen = (value: boolean) => {
    setIsOpen(value);
    setError(null);
  };

  return (
    <>
      <DialogTrigger onOpen={() => changeOpen(true)}>
        <Button fullWidth>Enable account</Button>
      </DialogTrigger>
      <Dialog
        opened={isOpen}
        onClose={() => changeOpen(false)}
        icon={UserCheckIcon}
        title="Enable account"
        description="Lets them sign in again, as a member with the role they had."
        error={error}
        footer={
          <>
            <Button variant="default" onClick={() => changeOpen(false)}>
              Cancel
            </Button>
            <LoadingButton
              onClick={() => startTransition(onEnableAccount)}
              loading={isEnablingUser}
              loadingLabel="Enabling…"
              disabled={email !== userToEnable.email}
            >
              Enable account
            </LoadingButton>
          </>
        }
      >
        <FormSection>
          <Stack gap="md">
            <TextInput
              type="email"
              label={
                <>
                  To confirm, please enter the accounts email address <br />({userToEnable.email}).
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
