import type { SubscriptionClaim } from '@graffiti/db/types';
import { cn } from '@graffiti/ui/lib/utils';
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
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { SubscriptionClaimView } from '~/client/admin/teams-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

import { SubscriptionClaimForm } from '../forms/subscription-claim-form';
import type { SubscriptionClaimFormValues } from '../forms/subscription-claim-form';
import classes from './dialogs.module.css';

export type ClaimUpdateDialogProps = {
  claim: Pick<SubscriptionClaim, 'id'> & Omit<SubscriptionClaim, 'createdAt' | 'updatedAt'>;
  trigger: React.ReactNode;
  onSuccess?: () => Promise<void>;
};

export const ClaimUpdateDialog = ({ claim, trigger, onSuccess }: ClaimUpdateDialogProps) => {
  const { toast } = useToast();

  const [open, setOpen] = useState(false);

  const [isPending, setIsPending] = useState(false);

  const fate = useFateClient();

  const updateClaim = async (data: SubscriptionClaimFormValues) => {
    setIsPending(true);

    try {
      await unwrapMutation(
        fate.mutations.subscriptionClaim.update({
          input: {
            id: claim.id,
            data,
          },
          view: SubscriptionClaimView,
        }),
      );

      await onSuccess?.();

      toast({
        title: 'Subscription claim updated successfully.',
      });

      setOpen(false);
    } catch {
      toast({
        title: 'Failed to update subscription claim.',
        variant: 'destructive',
      });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild onClick={(e) => e.stopPropagation()}>
        {trigger}
      </DialogTrigger>

      <DialogContent className={cn(classes.narrow, classes.scrollable)}>
        <DialogHeader>
          <DialogTitle>Update Subscription Claim</DialogTitle>
          <DialogDescription>Modify the details of the subscription claim.</DialogDescription>
        </DialogHeader>

        <SubscriptionClaimForm
          subscriptionClaim={claim}
          onFormSubmit={updateClaim}
          formSubmitTrigger={
            <>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
                  Cancel
                </Button>

                <Button type="submit" loading={isPending}>
                  Update Claim
                </Button>
              </DialogFooter>
            </>
          }
        />
      </DialogContent>
    </Dialog>
  );
};
