import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import { Input } from "@graffiti/ui/primitives/input";
import { Notice } from "@graffiti/ui/primitives/notice";
import { SettingsRow } from "@graffiti/ui/primitives/settings-row";
import { useState, useTransition } from "react";
import { useFateClient } from "react-fate";
import { match } from "ts-pattern";

import { AdminUserView } from "~/client/admin/users-views";
import type { TAdminUser } from "~/client/admin/users-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import classes from "./dialogs.module.css";

export type AdminUserDisableDialogProps = {
  className?: string;
  userToDisable: TAdminUser;
};

export const AdminUserDisableDialog = ({
  className,
  userToDisable,
}: AdminUserDisableDialogProps) => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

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
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = match(error.code)
        .with(AppErrorCode.NOT_FOUND, () => "User not found.")
        .with(AppErrorCode.UNAUTHORIZED, () => "You are not authorized to disable this user.")
        .otherwise(() => "An error occurred while disabling the user.");

      setError(errorMessage);
    }
  };

  return (
    <div className={className}>
      <SettingsRow
        tone="danger"
        label="Disable Account"
        actions={
          <Dialog onOpenChange={() => setError(null)}>
            <DialogTrigger asChild>
              <Button variant="destructive">Disable Account</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader className={classes.headerLoose}>
                <DialogTitle>Disable Account</DialogTitle>
                <Notice tone="danger" className={classes.dangerSelection}>
                  This action is reversible, but please be careful as the account may be affected
                  permanently (e.g. their settings and contents not being restored properly).
                </Notice>
              </DialogHeader>
              <div>
                <DialogDescription>
                  To confirm, please enter the accounts email address <br />({userToDisable.email}
                  ).
                </DialogDescription>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <DialogFooter>
                {error && (
                  <div className={classes.grow}>
                    <ControlNote>{error}</ControlNote>
                  </div>
                )}

                <Button
                  onClick={() => startTransition(onDisableAccount)}
                  loading={isDisablingUser}
                  disabled={email !== userToDisable.email}
                >
                  Disable account
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
        description={
          <>
            Disabling the user results in the user not being able to use the account. It also
            disables all the related contents such as subscription, webhooks, teams, and API keys.
          </>
        }
      />
    </div>
  );
};
