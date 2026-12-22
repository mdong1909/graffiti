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
  const [open, setOpen] = useState(false);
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

      setOpen(false);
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
    setOpen(newOpen);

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
          <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
              <Button variant="destructive">Reset 2FA</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader className={classes.headerLoose}>
                <DialogTitle>Reset Two Factor Authentication</DialogTitle>
              </DialogHeader>
              <Notice tone="danger" className={classes.dangerSelection}>
                This action is irreversible. Please ensure you have informed the user before
                proceeding.
              </Notice>
              <div>
                <DialogDescription>
                  To confirm, please enter the accounts email address <br />({user.email}).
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
                  disabled={email !== user.email}
                  onClick={() => startTransition(onResetTwoFactor)}
                  loading={isResettingTwoFactor}
                >
                  Reset 2FA
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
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
