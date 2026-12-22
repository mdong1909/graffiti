import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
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
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useRouter } from '@void/react';
import { useState, useTransition } from 'react';
import { useFateClient } from 'react-fate';
import { match } from 'ts-pattern';

import { AdminResultView } from '~/client/admin/users-views';
import type { TAdminUser } from '~/client/admin/users-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import classes from './dialogs.module.css';

export type AdminUserDeleteDialogProps = {
  className?: string;
  user: TAdminUser;
};

export const AdminUserDeleteDialog = ({ className, user }: AdminUserDeleteDialogProps) => {
  const { toast } = useToast();
  const router = useRouter();
  const [email, setEmail] = useState('');

  const fate = useFateClient();
  const [isDeletingUser, startTransition] = useTransition();

  const onDeleteAccount = async () => {
    try {
      await unwrapMutation(
        fate.mutations.adminUser.delete({
          input: {
            id: user.id,
          },
          view: AdminResultView,
        }),
      );

      await router.visit('/admin/users');

      toast({
        title: 'Account deleted',
        description: 'The account has been deleted successfully.',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = match(error.code)
        .with(AppErrorCode.NOT_FOUND, () => 'User not found.')
        .with(AppErrorCode.UNAUTHORIZED, () => 'You are not authorized to delete this user.')
        .otherwise(() => 'An error occurred while deleting the user.');

      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
        duration: 7500,
      });
    }
  };

  return (
    <div className={className}>
      <Alert className={classes.alertRow} variant="neutral">
        <div>
          <AlertTitle>Delete Account</AlertTitle>
          <AlertDescription className={classes.alertSummary}>
            Delete the users account and all its contents. This action is irreversible and will cancel their
            subscription, so proceed with caution.
          </AlertDescription>
        </div>

        <div className={classes.noShrink}>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="destructive">Delete Account</Button>
            </DialogTrigger>

            <DialogContent>
              <DialogHeader className={classes.headerLoose}>
                <DialogTitle>Delete Account</DialogTitle>

                <Alert variant="destructive">
                  <AlertDescription className={classes.dangerSelection}>
                    This action is not reversible. Please be certain.
                  </AlertDescription>
                </Alert>
              </DialogHeader>

              <div>
                <DialogDescription>
                  To confirm, please enter the accounts email address <br />({user.email}).
                </DialogDescription>

                <Input
                  className={classes.spacedSm}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <DialogFooter>
                <Button
                  onClick={() => startTransition(onDeleteAccount)}
                  loading={isDeletingUser}
                  variant="destructive"
                  disabled={email !== user.email}
                >
                  Delete account
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </Alert>
    </div>
  );
};
