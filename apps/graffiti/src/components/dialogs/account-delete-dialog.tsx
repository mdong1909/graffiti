import { useSession } from '@graffiti/lib/client-only/providers/session';
import { Alert, AlertDescription, AlertTitle } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { Input } from '@graffiti/ui/primitives/input';
import { Label } from '@graffiti/ui/primitives/label';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Text } from '@mantine/core';
import { useState } from 'react';
import { useFateClient } from 'react-fate';
import { auth } from 'void/client';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { ViewerProfileView } from '~/client/viewer/views';

import classes from './account-delete-dialog.module.css';
import shared from './dialogs.module.css';

export type AccountDeleteDialogProps = {
  className?: string;
};

export const AccountDeleteDialog = ({ className }: AccountDeleteDialogProps) => {
  const { user } = useSession();

  const { toast } = useToast();

  const hasTwoFactorAuthentication = user.twoFactorEnabled;

  const [enteredEmail, setEnteredEmail] = useState<string>('');

  const fate = useFateClient();

  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const onDeleteAccount = async () => {
    setIsDeletingAccount(true);

    try {
      await unwrapMutation(
        fate.mutations.viewer.delete({
          input: {},
          view: ViewerProfileView,
        }),
      );

      toast({
        title: 'Account deleted',
        description: 'Your account has been deleted successfully.',
        duration: 5000,
      });

      await auth.signOut();

      window.location.assign('/signin');
    } catch {
      toast({
        title: 'An unknown error occurred',
        variant: 'destructive',
        description: 'We encountered an unknown error while attempting to delete your account. Please try again later.',
      });
    }

    setIsDeletingAccount(false);
  };

  return (
    <div className={className}>
      <Alert className={shared.alertRow} variant="neutral">
        <div>
          <AlertTitle>Delete Account</AlertTitle>
          <AlertDescription className={classes.summary}>
            Delete your account and all its contents, including completed documents. This action is irreversible and
            will cancel your subscription, so proceed with caution.
          </AlertDescription>
        </div>

        <div className={shared.noShrink}>
          <Dialog onOpenChange={() => setEnteredEmail('')}>
            <DialogTrigger asChild>
              <Button variant="destructive">Delete Account</Button>
            </DialogTrigger>

            <DialogContent>
              <DialogHeader className={classes.header}>
                <DialogTitle>Delete Account</DialogTitle>

                <Alert variant="destructive">
                  <AlertDescription className={shared.dangerSelection}>
                    This action is not reversible. Please be certain.
                  </AlertDescription>
                </Alert>

                {hasTwoFactorAuthentication && (
                  <Alert variant="destructive">
                    <AlertDescription className={shared.dangerSelection}>
                      Disable Two Factor Authentication before deleting your account.
                    </AlertDescription>
                  </Alert>
                )}

                <DialogDescription>
                  Graffiti will delete{' '}
                  <Text span fw={600}>
                    all of your documents
                  </Text>
                  , along with all of your completed documents, signatures, and all other resources belonging to your
                  Account.
                </DialogDescription>
              </DialogHeader>

              {!hasTwoFactorAuthentication && (
                <div>
                  <Label>
                    Please type{' '}
                    <Text span fw={600} c="dimmed">
                      {user.email}
                    </Text>{' '}
                    to confirm.
                  </Label>

                  <Input
                    type="text"
                    className={shared.spacedSm}
                    aria-label="Confirm Email"
                    value={enteredEmail}
                    onChange={(e) => setEnteredEmail(e.target.value)}
                  />
                </div>
              )}
              <DialogFooter>
                <Button
                  onClick={onDeleteAccount}
                  loading={isDeletingAccount}
                  variant="destructive"
                  disabled={hasTwoFactorAuthentication || enteredEmail !== user.email}
                >
                  {isDeletingAccount ? 'Deleting account...' : 'Confirm Deletion'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </Alert>
    </div>
  );
};
