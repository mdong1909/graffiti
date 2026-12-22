import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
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
import { Label } from '@graffiti/ui/primitives/label';
import { Textarea } from '@graffiti/ui/primitives/textarea';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useEffect, useState } from 'react';
import { useFateClient } from 'react-fate';

import { useEnvelopeScreenRefresh } from '~/client/envelope/envelope-screen-refresh';
import { usePendingAction } from '~/client/envelope/use-pending-action';
import { EnvelopeIdView } from '~/client/envelope/views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useCurrentTeam } from '~/providers/team';
import classes from './dialogs.module.css';

export type EnvelopeCancelDialogProps = {
  id: string;
  title: string;
  trigger?: React.ReactNode;
  onCancel?: () => Promise<void> | void;
};

export const EnvelopeCancelDialog = ({ id, title, trigger, onCancel }: EnvelopeCancelDialogProps) => {
  const { toast } = useToast();
  const fate = useFateClient();
  const team = useCurrentTeam();
  const refresh = useEnvelopeScreenRefresh();

  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');

  const [cancelEnvelope, isPending] = usePendingAction(async () => {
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
      toast({
        title: 'Something went wrong',
        description: 'This document could not be cancelled at this time. Please try again.',
        variant: 'destructive',
        duration: 7500,
      });

      return;
    }

    toast({
      title: 'Document cancelled',
      description: `"${title}" has been successfully cancelled`,
      duration: 5000,
    });

    await refresh();

    await onCancel?.();

    setOpen(false);
  });

  useEffect(() => {
    if (open) {
      setReason('');
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={(value) => !isPending && setOpen(value)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription>
            You are about to cancel <strong>"{title}"</strong>
          </DialogDescription>
        </DialogHeader>

        <Alert variant="warning" className={classes.pullUp}>
          <AlertDescription>
            <p>Once confirmed, the following will occur:</p>

            <ul className={classes.list}>
              <li>The document signing process will be stopped</li>
              <li>Recipients will be notified that the document was cancelled</li>
              <li>The document will remain in your dashboard marked as Cancelled</li>
            </ul>
          </AlertDescription>
        </Alert>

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
          <DialogClose asChild>
            <Button type="button" variant="secondary" disabled={isPending}>
              Cancel
            </Button>
          </DialogClose>

          <Button type="button" loading={isPending} onClick={() => void cancelEnvelope()} variant="destructive">
            Cancel document
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
