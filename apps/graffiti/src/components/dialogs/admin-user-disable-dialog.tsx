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
import { useState, useTransition } from 'react';
import { useFateClient } from 'react-fate';
import { match } from 'ts-pattern';

import { AdminUserView } from '~/client/admin/users-views';
import type { TAdminUser } from '~/client/admin/users-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import classes from './dialogs.module.css';

export type AdminUserDisableDialogProps = {
  className?: string;
  userToDisable: TAdminUser;
};

export const AdminUserDisableDialog = ({ className, userToDisable }: AdminUserDisableDialogProps) => {
  const { toast } = useToast();

  const [email, setEmail] = useState('');

  const fate = useFateClient();
  const [isDisablingUser, startTransition] = useTransition();

  const onDisableAccount = async () => {
    try {
      await unwrapMutation(
        fate.mutations.adminUser.disable({
          input: {
            id: userToDisable.id,
          },
          view: AdminUserView,
        }),
      );

      toast({
        title: 'Account disabled',
        description: 'The account has been disabled successfully.',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = match(error.code)
        .with(AppErrorCode.NOT_FOUND, () => 'User not found.')
        .with(AppErrorCode.UNAUTHORIZED, () => 'You are not authorized to disable this user.')
        .otherwise(() => 'An error occurred while disabling the user.');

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
          <AlertTitle>Disable Account</AlertTitle>
          <AlertDescription className={classes.alertSummary}>
            Disabling the user results in the user not being able to use the account. It also disables all the related
            contents such as subscription, webhooks, teams, and API keys.
          </AlertDescription>
        </div>

        <div className={classes.noShrink}>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="destructive">Disable Account</Button>
            </DialogTrigger>

            <DialogContent>
              <DialogHeader className={classes.headerLoose}>
                <DialogTitle>Disable Account</DialogTitle>

                <Alert variant="destructive">
                  <AlertDescription className={classes.dangerSelection}>
                    This action is reversible, but please be careful as the account may be affected permanently (e.g.
                    their settings and contents not being restored properly).
                  </AlertDescription>
                </Alert>
              </DialogHeader>

              <div>
                <DialogDescription>
                  To confirm, please enter the accounts email address <br />({userToDisable.email}
                  ).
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
                  onClick={() => startTransition(onDisableAccount)}
                  loading={isDisablingUser}
                  variant="destructive"
                  disabled={email !== userToDisable.email}
                >
                  Disable account
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </Alert>
    </div>
  );
};
