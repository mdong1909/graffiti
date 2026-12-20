import { trpc as trpcReact } from '@documenso/trpc/react';
import { Alert, AlertDescription } from '@documenso/ui/primitives/alert';
import { Button } from '@documenso/ui/primitives/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@documenso/ui/primitives/dialog';
import { Label } from '@documenso/ui/primitives/label';
import { Textarea } from '@documenso/ui/primitives/textarea';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { useEffect, useState } from 'react';

export type EnvelopeCancelDialogProps = {
  id: string;
  title: string;
  trigger?: React.ReactNode;
  onCancel?: () => Promise<void> | void;
};

export const EnvelopeCancelDialog = ({ id, title, trigger, onCancel }: EnvelopeCancelDialogProps) => {
  const { toast } = useToast();
  const trpcUtils = trpcReact.useUtils();

  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');

  const { mutateAsync: cancelEnvelope, isPending } = trpcReact.envelope.cancel.useMutation({
    onSuccess: async () => {
      toast({
        title: 'Document cancelled',
        description: `"${title}" has been successfully cancelled`,
        duration: 5000,
      });

      await trpcUtils.document.findDocumentsInternal.invalidate();

      await onCancel?.();

      setOpen(false);
    },
    onError: () => {
      toast({
        title: 'Something went wrong',
        description: 'This document could not be cancelled at this time. Please try again.',
        variant: 'destructive',
        duration: 7500,
      });
    },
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

        <Alert variant="warning" className="-mt-1">
          <AlertDescription>
            <p>Once confirmed, the following will occur:</p>

            <ul className="mt-0.5 list-inside list-disc">
              <li>The document signing process will be stopped</li>
              <li>Recipients will be notified that the document was cancelled</li>
              <li>The document will remain in your dashboard marked as Cancelled</li>
            </ul>
          </AlertDescription>
        </Alert>

        <div className="flex flex-col gap-2">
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

          <Button
            type="button"
            loading={isPending}
            onClick={() => void cancelEnvelope({ envelopeId: id, reason: reason || undefined })}
            variant="destructive"
          >
            Cancel document
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
