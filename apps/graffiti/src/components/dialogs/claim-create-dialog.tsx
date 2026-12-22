import { generateDefaultSubscriptionClaim } from "@graffiti/lib/utils/team-claims";
import { cn } from "@graffiti/ui/lib/utils";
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
import { useState } from "react";
import { useFateClient, useRefetch } from "react-fate";

import { SubscriptionClaimView } from "~/client/admin/teams-views";
import { useSubscriptionClaimsRequest } from "~/client/admin/use-subscription-claims-request";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import { SubscriptionClaimForm } from "../forms/subscription-claim-form";
import type { SubscriptionClaimFormValues } from "../forms/subscription-claim-form";

import classes from "./dialogs.module.css";

export const ClaimCreateDialog = () => {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isPending, setIsPending] = useState(false);

  const fate = useFateClient();
  const refetchClaims = useRefetch(useSubscriptionClaimsRequest());

  const createClaim = async (data: SubscriptionClaimFormValues) => {
    setIsPending(true);
    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.subscriptionClaim.create({
          input: data,
          view: SubscriptionClaimView,
        }),
      );

      await refetchClaims();

      setOpen(false);
    } catch {
      setError("Failed to create subscription claim.");
    } finally {
      setIsPending(false);
    }
  };

  const onOpenChange = (next: boolean) => {
    if (!next) {
      setError(null);
    }

    setOpen(next);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild={true}>
        <Button className={classes.noShrink} variant="secondary">
          Create claim
        </Button>
      </DialogTrigger>

      <DialogContent className={cn(classes.narrow, classes.scrollable)}>
        <DialogHeader>
          <DialogTitle>Create Subscription Claim</DialogTitle>
          <DialogDescription>
            Fill in the details to create a new subscription claim.
          </DialogDescription>
        </DialogHeader>

        <SubscriptionClaimForm
          subscriptionClaim={{
            ...generateDefaultSubscriptionClaim(),
          }}
          onFormSubmit={createClaim}
          formSubmitTrigger={
            <DialogFooter>
              {error && (
                <div className={classes.grow}>
                  <ControlNote>{error}</ControlNote>
                </div>
              )}

              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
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
