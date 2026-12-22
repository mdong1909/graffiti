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

export type AdminUserResetTwoFactorDialogProps = {
  className?: string;
  user: TAdminUser;
};

export const AdminUserResetTwoFactorDialog = ({ className, user }: AdminUserResetTwoFactorDialogProps) => {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [open, setOpen] = useState(false);

  const fate = useFateClient();
  const [isResettingTwoFactor, startTransition] = useTransition();

  const onResetTwoFactor = async () => {
    try {
      await unwrapMutation(
        fate.mutations.adminUser.resetTwoFactor({
          input: {
            userId: user.id,
          },
          view: AdminUserView,
        }),
      );

      toast({
        title: '2FA Reset',
        description: `The user's two factor authentication has been reset successfully.`,
        duration: 5000,
      });

      setOpen(false);
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = match(error.code)
        .with(AppErrorCode.NOT_FOUND, () => 'User not found.')
        .with(
          AppErrorCode.UNAUTHORIZED,
          () => 'You are not authorized to reset two factor authentcation for this user.',
        )
        .otherwise(() => 'An error occurred while resetting two factor authentication for the user.');

      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
        duration: 7500,
      });
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);

    if (!newOpen) {
      setEmail('');
    }
  };

  return (
    <div className={className}>
      <Alert className={classes.alertRow} variant="neutral">
        <div>
          <AlertTitle>Reset Two Factor Authentication</AlertTitle>
          <AlertDescription className={classes.alertSummary}>
            Reset the users two factor authentication. This action is irreversible and will disable two factor
            authentication for the user.
          </AlertDescription>
        </div>

        <div className={classes.noShrink}>
          <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
              <Button variant="destructive">Reset 2FA</Button>
            </DialogTrigger>

            <DialogContent>
              <DialogHeader className={classes.headerLoose}>
                <DialogTitle>Reset Two Factor Authentication</DialogTitle>
              </DialogHeader>

              <Alert variant="destructive">
                <AlertDescription className={classes.dangerSelection}>
                  This action is irreversible. Please ensure you have informed the user before proceeding.
                </AlertDescription>
              </Alert>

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
                  variant="destructive"
                  disabled={email !== user.email}
                  onClick={() => startTransition(onResetTwoFactor)}
                  loading={isResettingTwoFactor}
                >
                  Reset 2FA
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </Alert>
    </div>
  );
};
