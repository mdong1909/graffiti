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
import { parsePendingSignatures } from "~/tools/esignature/documents/pending-signatures";

import classes from "../ui/dialogs.module.css";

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
                  Their drafts and documents still out for signing go to the owner, and stay with
                  the owner if you enable the account again.
                </Notice>
                {pendingSignatures.length > 0 && (
                  <Notice tone="warning">
                    {pendingSignatures.length === 1
                      ? "1 document is waiting for their signature"
                      : `${pendingSignatures.length} documents are waiting for their signature`}
                    . Once the account is off, open each one and put someone else in their place.
                  </Notice>
                )}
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
            Ends their membership and signs them out. Their name stays on past work, and you can
            enable the account again.
          </>
        }
      />
    </div>
  );
};
