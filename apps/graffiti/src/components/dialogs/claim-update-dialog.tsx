import type { SubscriptionClaim } from "@graffiti/db/types";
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
import { useFateClient } from "react-fate";

import { SubscriptionClaimView } from "~/client/admin/teams-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import { SubscriptionClaimForm } from "../forms/subscription-claim-form";
import type { SubscriptionClaimFormValues } from "../forms/subscription-claim-form";

import classes from "./dialogs.module.css";

export type ClaimUpdateDialogProps = {
  claim: Pick<SubscriptionClaim, "id"> & Omit<SubscriptionClaim, "createdAt" | "updatedAt">;
  trigger: React.ReactNode;
  onSuccess?: () => Promise<void>;
};

export const ClaimUpdateDialog = ({ claim, trigger, onSuccess }: ClaimUpdateDialogProps) => {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isPending, setIsPending] = useState(false);

  const fate = useFateClient();

  const updateClaim = async (data: SubscriptionClaimFormValues) => {
    setIsPending(true);
    setError(null);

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

      setOpen(false);
    } catch {
      setError("Failed to update subscription claim.");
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
