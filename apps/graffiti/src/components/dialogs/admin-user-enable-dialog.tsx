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
import { SettingsRow } from "@graffiti/ui/primitives/settings-row";
import { useState, useTransition } from "react";
import { useFateClient } from "react-fate";
import { match } from "ts-pattern";

import { AdminUserView } from "~/client/admin/users-views";
import type { TAdminUser } from "~/client/admin/users-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import classes from "./dialogs.module.css";

export type AdminUserEnableDialogProps = {
  className?: string;
  userToEnable: TAdminUser;
};

export const AdminUserEnableDialog = ({ className, userToEnable }: AdminUserEnableDialogProps) => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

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
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = match(error.code)
        .with(AppErrorCode.NOT_FOUND, () => "User not found.")
        .with(AppErrorCode.UNAUTHORIZED, () => "You are not authorized to enable this user.")
        .otherwise(() => "An error occurred while enabling the user.");

      setError(errorMessage);
    }
  };

  return (
    <div className={className}>
      <SettingsRow
        label="Enable Account"
        actions={
          <Dialog onOpenChange={() => setError(null)}>
            <DialogTrigger asChild>
              <Button>Enable Account</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader className={classes.headerLoose}>
                <DialogTitle>Enable Account</DialogTitle>
              </DialogHeader>
              <div>
                <DialogDescription>
                  To confirm, please enter the accounts email address <br />({userToEnable.email}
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
                  onClick={() => startTransition(onEnableAccount)}
                  loading={isEnablingUser}
                  disabled={email !== userToEnable.email}
                >
                  Enable account
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
        description={
          <>
            Enabling the account results in the user being able to use the account again, and all
            the related features such as webhooks, teams, and API keys for example.
          </>
        }
      />
    </div>
  );
};
