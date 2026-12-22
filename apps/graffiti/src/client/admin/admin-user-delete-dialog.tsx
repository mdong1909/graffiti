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
import { useRouter } from "@void/react";
import { useState, useTransition } from "react";
import { useFateClient } from "react-fate";
import { match } from "ts-pattern";

import { AdminResultView } from "~/client/admin/users-views";
import type { TAdminUser } from "~/client/admin/users-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import classes from "../ui/dialogs.module.css";

export type AdminUserDeleteDialogProps = {
  className?: string;
  user: TAdminUser;
};

export const AdminUserDeleteDialog = ({ className, user }: AdminUserDeleteDialogProps) => {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const fate = useFateClient();
  const [isDeletingUser, startTransition] = useTransition();

  const onDeleteAccount = async () => {
    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.adminUser.delete({
          input: {
            id: user.id,
          },
          view: AdminResultView,
        }),
      );

      await router.visit("/admin/users");
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = match(error.code)
        .with(AppErrorCode.NOT_FOUND, () => "User not found.")
        .with(AppErrorCode.UNAUTHORIZED, () => "You are not authorized to delete this user.")
        .otherwise(() => "An error occurred while deleting the user.");

      setError(errorMessage);
    }
  };

  return (
    <div className={className}>
      <SettingsRow
        tone="danger"
        label="Delete Account"
        actions={
          <Dialog onOpenChange={() => setError(null)}>
            <DialogTrigger asChild>
              <Button variant="destructive">Delete Account</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader className={classes.headerLoose}>
                <DialogTitle>Delete Account</DialogTitle>
                <Notice tone="danger" className={classes.dangerSelection}>
                  This action is not reversible. Please be certain.
                </Notice>
              </DialogHeader>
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
                  onClick={() => startTransition(onDeleteAccount)}
                  loading={isDeletingUser}
                  disabled={email !== user.email}
                >
                  Delete account
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
        description={
          <>
            Delete the users account and all its contents. This action is irreversible and will
            cancel their subscription, so proceed with caution.
          </>
        }
      />
    </div>
  );
};
