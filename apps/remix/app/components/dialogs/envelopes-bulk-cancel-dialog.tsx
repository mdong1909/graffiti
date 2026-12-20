import { trpc } from '@documenso/trpc/react';
import { Alert, AlertDescription } from '@documenso/ui/primitives/alert';
import { Button } from '@documenso/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@documenso/ui/primitives/dialog';
import { Label } from '@documenso/ui/primitives/label';
import { Textarea } from '@documenso/ui/primitives/textarea';
import { useToast } from '@documenso/ui/primitives/use-toast';
import type * as DialogPrimitive from '@radix-ui/react-dialog';
import { useEffect, useState } from 'react';

export type EnvelopesBulkCancelDialogProps = {
  envelopeIds: Array<string>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
} & Omit<DialogPrimitive.DialogProps, 'children'>;

export const EnvelopesBulkCancelDialog = ({
  envelopeIds,
  open,
  onOpenChange,
  onSuccess,
  ...props
}: EnvelopesBulkCancelDialogProps) => {
  const { toast } = useToast();

  const trpcUtils = trpc.useUtils();

  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
    }
  }, [open]);

  const { mutateAsync: bulkCancelEnvelopes, isPending } = trpc.envelope.bulk.cancel.useMutation({
    onSuccess: async (result) => {
      await trpcUtils.document.findDocumentsInternal.invalidate();

      if (result.failedIds.length > 0) {
        toast({
          title: 'Documents partially cancelled',
          description: `${result.cancelledCount === 1 ? `${result.cancelledCount} document cancelled.` : `${result.cancelledCount} documents cancelled.`} ${result.failedIds.length === 1 ? `${result.failedIds.length} document could not be cancelled.` : `${result.failedIds.length} documents could not be cancelled.`}`,
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Documents cancelled',
          description:
            result.cancelledCount === 1
              ? `${result.cancelledCount} document has been cancelled.`
              : `${result.cancelledCount} documents have been cancelled.`,
          variant: 'default',
        });
      }

      onSuccess?.();
      onOpenChange(false);
    },
    onError: () => {
      toast({
        title: 'Error',
        description: 'An error occurred while cancelling the documents.',
        variant: 'destructive',
      });
    },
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

            <p className="mt-1">Once confirmed, the following will occur:</p>

            <ul className="mt-0.5 list-inside list-disc">
              <li>The document signing process will be stopped</li>
              <li>Recipients will be notified that the document was cancelled</li>
              <li>The documents will remain in your dashboard marked as Cancelled</li>
            </ul>
          </AlertDescription>
        </Alert>

        <div className="flex flex-col gap-2">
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
              void bulkCancelEnvelopes({ envelopeIds, reason: reason || undefined });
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
