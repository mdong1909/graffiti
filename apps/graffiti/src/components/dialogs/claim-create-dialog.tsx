import { generateDefaultSubscriptionClaim } from '@graffiti/lib/utils/team-claims';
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
import { useFateClient, useRefetch } from 'react-fate';

import { SubscriptionClaimView } from '~/client/admin/teams-views';
import { useSubscriptionClaimsRequest } from '~/client/admin/use-subscription-claims-request';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

import { SubscriptionClaimForm } from '../forms/subscription-claim-form';
import type { SubscriptionClaimFormValues } from '../forms/subscription-claim-form';
import classes from './dialogs.module.css';

export const ClaimCreateDialog = () => {
  const { toast } = useToast();

  const [open, setOpen] = useState(false);

  const [isPending, setIsPending] = useState(false);

  const fate = useFateClient();
  const refetchClaims = useRefetch(useSubscriptionClaimsRequest());

  const createClaim = async (data: SubscriptionClaimFormValues) => {
    setIsPending(true);

    try {
      await unwrapMutation(
        fate.mutations.subscriptionClaim.create({
          input: data,
          view: SubscriptionClaimView,
        }),
      );

      await refetchClaims();

      toast({
        title: 'Subscription claim created successfully.',
      });

      setOpen(false);
    } catch {
      toast({
        title: 'Failed to create subscription claim.',
        variant: 'destructive',
      });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild={true}>
        <Button className={classes.noShrink} variant="secondary">
          Create claim
        </Button>
      </DialogTrigger>

      <DialogContent className={cn(classes.narrow, classes.scrollable)}>
        <DialogHeader>
          <DialogTitle>Create Subscription Claim</DialogTitle>
          <DialogDescription>Fill in the details to create a new subscription claim.</DialogDescription>
        </DialogHeader>

        <SubscriptionClaimForm
          subscriptionClaim={{
            ...generateDefaultSubscriptionClaim(),
          }}
          onFormSubmit={createClaim}
          formSubmitTrigger={
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
                Cancel
              </Button>

              <Button type="submit" loading={isPending}>
                Create Claim
              </Button>
            </DialogFooter>
          }
        />
      </DialogContent>
    </Dialog>
  );
};
