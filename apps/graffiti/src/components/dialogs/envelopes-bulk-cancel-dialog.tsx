import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import type { DialogProps } from '@graffiti/ui/primitives/dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@graffiti/ui/primitives/dialog';
import { Label } from '@graffiti/ui/primitives/label';
import { Textarea } from '@graffiti/ui/primitives/textarea';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useFateClient } from 'react-fate';

import { useEffect, useState } from 'react';
import { useEnvelopeScreenRefresh } from '~/client/envelope/envelope-screen-refresh';
import { usePendingAction } from '~/client/envelope/use-pending-action';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useCurrentTeam } from '~/providers/team';
import classes from './dialogs.module.css';

export type EnvelopesBulkCancelDialogProps = {
  envelopeIds: Array<string>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
} & Omit<DialogProps, 'children'>;

export const EnvelopesBulkCancelDialog = ({
  envelopeIds,
  open,
  onOpenChange,
  onSuccess,
  ...props
}: EnvelopesBulkCancelDialogProps) => {
  const { toast } = useToast();

  const fate = useFateClient();
  const team = useCurrentTeam();
  const refresh = useEnvelopeScreenRefresh();

  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
    }
  }, [open]);

  const [runBulkCancel, isPending] = usePendingAction(async () => {
    let result: { count: number; failedIds: Array<string> };

    try {
      result = await unwrapMutation(
        fate.mutations.envelope.bulkCancel({
          input: {
            teamId: team.id,
            envelopeIds,
            reason: reason || undefined,
          },
          view: BULK_RESULT_SELECTION,
        }),
      );
    } catch {
      toast({
        title: 'Error',
        description: 'An error occurred while cancelling the documents.',
        variant: 'destructive',
      });

      return;
    }

    await refresh();

    if (result.failedIds.length > 0) {
      toast({
        title: 'Documents partially cancelled',
        description: `${result.count === 1 ? `${result.count} document cancelled.` : `${result.count} documents cancelled.`} ${result.failedIds.length === 1 ? `${result.failedIds.length} document could not be cancelled.` : `${result.failedIds.length} documents could not be cancelled.`}`,
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Documents cancelled',
        description:
          result.count === 1
            ? `${result.count} document has been cancelled.`
            : `${result.count} documents have been cancelled.`,
        variant: 'default',
      });
    }

    onSuccess?.();
    onOpenChange(false);
  });

  return (
    <Dialog {...props} open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel Documents</DialogTitle>

          <DialogDescription>
            {envelopeIds.length === 1
              ? 'You are about to cancel the selected document.'
              : `You are about to cancel ${envelopeIds.length} documents.`}
          </DialogDescription>
        </DialogHeader>

        <Alert variant="warning">
          <AlertDescription>
            <p>Only pending documents you have permission to manage will be cancelled.</p>

            <p className={classes.spacedXs}>Once confirmed, the following will occur:</p>

            <ul className={classes.list}>
              <li>The document signing process will be stopped</li>
              <li>Recipients will be notified that the document was cancelled</li>
              <li>The documents will remain in your dashboard marked as Cancelled</li>
            </ul>
          </AlertDescription>
        </Alert>

        <div className={classes.stackSm}>
          <Label htmlFor="bulk-cancel-reason">Reason (optional)</Label>

          <Textarea
            id="bulk-cancel-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Add an optional reason for cancelling these documents"
          />
        </div>

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>

          <Button
            onClick={(e) => {
              e.preventDefault();
              void runBulkCancel();
            }}
            loading={isPending}
            variant="destructive"
          >
            Cancel documents
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const BULK_RESULT_SELECTION = {
  id: true,
  count: true,
  failedIds: true,
} as const;
