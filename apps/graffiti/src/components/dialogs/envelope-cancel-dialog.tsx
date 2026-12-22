import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import { Label } from "@graffiti/ui/primitives/label";
import { Notice } from "@graffiti/ui/primitives/notice";
import { Textarea } from "@graffiti/ui/primitives/textarea";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { useEnvelopeScreenRefresh } from "~/client/envelope/envelope-screen-refresh";
import { usePendingAction } from "~/client/envelope/use-pending-action";
import { EnvelopeIdView } from "~/client/envelope/views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/providers/team";

import classes from "./dialogs.module.css";

export type EnvelopeCancelDialogProps = {
  id: string;
  title: string;
  trigger?: React.ReactNode;
  onCancel?: () => Promise<void> | void;
};

export const EnvelopeCancelDialog = ({
  id,
  title,
  trigger,
  onCancel,
}: EnvelopeCancelDialogProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();
  const refresh = useEnvelopeScreenRefresh();

  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [cancelEnvelope, isPending] = usePendingAction(async () => {
    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.envelope.cancel({
          input: {
            teamId: team.id,
            envelopeId: id,
            reason: reason || undefined,
          },
          view: EnvelopeIdView,
        }),
      );
    } catch {
      setError("This document could not be cancelled at this time. Please try again.");

      return;
    }

    await refresh();

    await onCancel?.();

    setOpen(false);
  });

  const onOpenChange = (value: boolean) => {
    if (isPending) {
      return;
    }

    if (value) {
      setReason("");
      setError(null);
    }

    setOpen(value);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription>
            You are about to cancel <strong>"{title}"</strong>
          </DialogDescription>
        </DialogHeader>

        <Notice tone="warning" className={classes.pullUp}>
          <p>Once confirmed, the following will occur:</p>

          <ul className={classes.list}>
            <li>The document signing process will be stopped</li>
            <li>Recipients will be notified that the document was cancelled</li>
            <li>The document will remain in your dashboard marked as Cancelled</li>
          </ul>
        </Notice>

        <div className={classes.stackSm}>
          <Label htmlFor="cancel-reason">Reason (optional)</Label>

          <Textarea
            id="cancel-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Add an optional reason for cancelling this document"
          />
        </div>

        <DialogFooter>
          {error && (
            <div className={classes.grow}>
              <ControlNote>{error}</ControlNote>
            </div>
          )}

          <DialogClose asChild>
            <Button type="button" variant="secondary" disabled={isPending}>
              Cancel
            </Button>
          </DialogClose>

          <Button
            type="button"
            loading={isPending}
            onClick={() => void cancelEnvelope()}
            variant="destructive"
          >
            Cancel document
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
