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

export type AdminUserEnableDialogProps = {
  className?: string;
  userToEnable: TAdminUser;
};

export const AdminUserEnableDialog = ({ className, userToEnable }: AdminUserEnableDialogProps) => {
  const { toast } = useToast();
  const [email, setEmail] = useState('');

  const fate = useFateClient();
  const [isEnablingUser, startTransition] = useTransition();

  const onEnableAccount = async () => {
    try {
      await unwrapMutation(
        fate.mutations.adminUser.enable({
          input: {
            id: userToEnable.id,
          },
          view: AdminUserView,
        }),
      );

      toast({
        title: 'Account enabled',
        description: 'The account has been enabled successfully.',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = match(error.code)
        .with(AppErrorCode.NOT_FOUND, () => 'User not found.')
        .with(AppErrorCode.UNAUTHORIZED, () => 'You are not authorized to enable this user.')
        .otherwise(() => 'An error occurred while enabling the user.');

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
          <AlertTitle>Enable Account</AlertTitle>
          <AlertDescription className={classes.alertSummary}>
            Enabling the account results in the user being able to use the account again, and all the related features
            such as webhooks, teams, and API keys for example.
          </AlertDescription>
        </div>

        <div className={classes.noShrink}>
          <Dialog>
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

                <Input
                  className={classes.spacedSm}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <DialogFooter>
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
        </div>
      </Alert>
    </div>
  );
};
