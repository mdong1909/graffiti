import { logger } from '@graffiti/lib/utils/logger';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import type { QueryObserverResult } from '@tanstack/react-query';
import { useState } from 'react';

import { authClient } from '../../client/auth-client';

type SessionLogoutAllDialogProps = {
  onSuccess?: () => Promise<QueryObserverResult>;
  disabled?: boolean;
};

export const SessionLogoutAllDialog = ({ onSuccess, disabled }: SessionLogoutAllDialogProps) => {
  const { toast } = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSignOutAllSessions = async () => {
    setIsLoading(true);

    try {
      const { error } = await authClient.revokeOtherSessions();

      if (error) {
        throw new Error(error.message);
      }

      if (onSuccess) {
        await onSuccess();
      }

      toast({
        title: 'Sessions have been revoked',
      });

      setIsOpen(false);
    } catch (error) {
      logger.error(error);

      toast({
        title: 'Error',
        description: 'Failed to sign out all sessions',
        variant: 'destructive',
      });
    }

    setIsLoading(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(value) => (isLoading ? undefined : setIsOpen(value))}>
      <DialogTrigger asChild>
        <Button variant="secondary" disabled={disabled}>
          Revoke all sessions
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Revoke all sessions</DialogTitle>
          <DialogDescription>
            This will sign you out of all other devices. You will need to sign in again on those devices to continue
            using your account.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary" disabled={isLoading}>
              Cancel
            </Button>
          </DialogClose>

          <Button loading={isLoading} variant="destructive" onClick={handleSignOutAllSessions}>
            Revoke all sessions
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
