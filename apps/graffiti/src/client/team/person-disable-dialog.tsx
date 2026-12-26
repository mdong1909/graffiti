import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Stack, TextInput } from "@mantine/core";
import { ProhibitIcon } from "@phosphor-icons/react";
import { useState, useTransition } from "react";
import { useFateClient } from "react-fate";
import { match } from "ts-pattern";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { AdminUserView } from "~/client/team/people-views";
import type { TAdminUser } from "~/client/team/people-views";
import { notifyTeamDataChanged } from "~/client/team/team-data-changed";
import { DialogTrigger } from "~/client/ui/dialog-trigger";
import { parsePendingSignatures } from "~/tools/esignature/documents/pending-signatures";

import classes from "../ui/dialogs.module.css";

export type PersonDisableDialogProps = {
  userToDisable: TAdminUser;
};

export const PersonDisableDialog = ({ userToDisable }: PersonDisableDialogProps) => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const pendingSignatures = parsePendingSignatures(userToDisable.pendingSignatures);

  const fate = useFateClient();
  const [isDisablingUser, startTransition] = useTransition();

  const onDisableAccount = async () => {
    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.adminUser.disable({
          input: {
            id: userToDisable.id,
          },
          view: AdminUserView,
        }),
      );

      void notifyTeamDataChanged();
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = match(error.code)
        .with(AppErrorCode.NOT_FOUND, () => "User not found.")
        .with(AppErrorCode.UNAUTHORIZED, () => "You are not authorized to disable this user.")
        .with(
          AppErrorCode.INVALID_REQUEST,
          () => "You cannot disable your own account, the owner's or the last admin's.",
        )
        .otherwise(() => "An error occurred while disabling the user.");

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
        <Button variant="default" c="red" fullWidth>
          Disable account
        </Button>
      </DialogTrigger>
      <Dialog
        opened={isOpen}
        onClose={() => changeOpen(false)}
        icon={ProhibitIcon}
        title="Disable account"
        error={error}
        footer={
          <>
            <Button variant="default" onClick={() => changeOpen(false)}>
              Cancel
            </Button>
            <LoadingButton
              color="red"
              onClick={() => startTransition(onDisableAccount)}
              loading={isDisablingUser}
              loadingLabel="Disabling…"
              disabled={email !== userToDisable.email}
            >
              Disable account
            </LoadingButton>
          </>
        }
      >
        <FormSection>
          <Stack gap="md">
            <Notice tone="danger" className={classes.dangerSelection}>
              This ends their membership and signs them out. Their drafts and documents still out
              for signing go to the owner, and stay with the owner if you enable the account again.
              Their open issues go to whoever gets new ones.
            </Notice>
            {pendingSignatures.length > 0 && (
              <Notice tone="warning">
                {pendingSignatures.length === 1
                  ? "1 document is waiting for their signature"
                  : `${pendingSignatures.length} documents are waiting for their signature`}
                . Once the account is off, open each one and put someone else in their place.
              </Notice>
            )}
            <TextInput
              type="email"
              label={
                <>
                  To confirm, please enter the accounts email address <br />({userToDisable.email}).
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
