import { useSession } from "@graffiti/lib/client-only/providers/session";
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
import { Label } from "@graffiti/ui/primitives/label";
import { Notice } from "@graffiti/ui/primitives/notice";
import { SettingsRow } from "@graffiti/ui/primitives/settings-row";
import { Text } from "@mantine/core";
import { useState } from "react";
import { useFateClient } from "react-fate";
import { auth } from "void/client";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { ViewerProfileView } from "~/client/viewer/views";

import classes from "./account-delete-dialog.module.css";
import shared from "./dialogs.module.css";

export type AccountDeleteDialogProps = {
  className?: string;
};

export const AccountDeleteDialog = ({ className }: AccountDeleteDialogProps) => {
  const { user } = useSession();

  const hasTwoFactorAuthentication = user.twoFactorEnabled;

  const [enteredEmail, setEnteredEmail] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const fate = useFateClient();

  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const onDeleteAccount = async () => {
    setIsDeletingAccount(true);
    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.viewer.delete({
          input: {},
          view: ViewerProfileView,
        }),
      );

      await auth.signOut();

      window.location.assign("/signin");
    } catch {
      setError(
        "We encountered an unknown error while attempting to delete your account. Please try again later.",
      );
    }

    setIsDeletingAccount(false);
  };

  return (
    <div className={className}>
      <SettingsRow
        tone="danger"
        label="Delete Account"
        actions={
          <Dialog
            onOpenChange={() => {
              setEnteredEmail("");
              setError(null);
            }}
          >
            <DialogTrigger asChild>
              <Button variant="destructive">Delete Account</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader className={classes.header}>
                <DialogTitle>Delete Account</DialogTitle>
                <Notice tone="danger" className={shared.dangerSelection}>
                  This action is not reversible. Please be certain.
                </Notice>
                {hasTwoFactorAuthentication && (
                  <Notice tone="danger" className={shared.dangerSelection}>
                    Disable Two Factor Authentication before deleting your account.
                  </Notice>
                )}
                <DialogDescription>
                  Graffiti will delete{" "}
                  <Text span fw={600}>
                    all of your documents
                  </Text>
                  , along with all of your completed documents, signatures, and all other resources
                  belonging to your Account.
                </DialogDescription>
              </DialogHeader>
              {!hasTwoFactorAuthentication && (
                <div>
                  <Label>
                    Please type{" "}
                    <Text span fw={600} c="dimmed">
                      {user.email}
                    </Text>{" "}
                    to confirm.
                  </Label>
                  <Input
                    type="text"
                    aria-label="Confirm Email"
                    value={enteredEmail}
                    onChange={(e) => setEnteredEmail(e.target.value)}
                  />
                </div>
              )}
              <DialogFooter>
                {error && (
                  <div className={shared.grow}>
                    <ControlNote>{error}</ControlNote>
                  </div>
                )}

                <Button
                  onClick={onDeleteAccount}
                  loading={isDeletingAccount}
                  disabled={hasTwoFactorAuthentication || enteredEmail !== user.email}
                >
                  {isDeletingAccount ? "Deleting account..." : "Confirm Deletion"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
        description={
          <>
            Delete your account and all its contents, including completed documents. This action is
            irreversible and will cancel your subscription, so proceed with caution.
          </>
        }
      />
    </div>
  );
};
