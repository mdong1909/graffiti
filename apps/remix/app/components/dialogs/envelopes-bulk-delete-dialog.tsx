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
import { useToast } from '@documenso/ui/primitives/use-toast';
import { EnvelopeType } from '@prisma/client';
import type * as DialogPrimitive from '@radix-ui/react-dialog';

export type EnvelopesBulkDeleteDialogProps = {
  envelopeIds: Array<string>;
  envelopeType: EnvelopeType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
} & Omit<DialogPrimitive.DialogProps, 'children'>;

export const EnvelopesBulkDeleteDialog = ({
  envelopeIds,
  envelopeType,
  open,
  onOpenChange,
  onSuccess,
  ...props
}: EnvelopesBulkDeleteDialogProps) => {
  const { toast } = useToast();

  const trpcUtils = trpc.useUtils();

  const isDocument = envelopeType === EnvelopeType.DOCUMENT;

  const { mutateAsync: bulkDeleteEnvelopes, isPending } = trpc.envelope.bulk.delete.useMutation({
    onSuccess: async (result) => {
      // Invalidate the appropriate query based on envelope type.
      await trpcUtils.document.findDocumentsInternal.invalidate();

      if (result.failedIds.length > 0) {
        toast({
          title: isDocument ? 'Documents partially deleted' : 'Templates partially deleted',
          description: `${result.deletedCount === 1 ? `${result.deletedCount} item deleted.` : `${result.deletedCount} items deleted.`} ${result.failedIds.length === 1 ? `${result.failedIds.length} item could not be deleted.` : `${result.failedIds.length} items could not be deleted.`}`,
          variant: 'destructive',
        });
      } else {
        toast({
          title: isDocument ? 'Documents deleted' : 'Templates deleted',
          description:
            result.deletedCount === 1
              ? `${result.deletedCount} item has been deleted.`
              : `${result.deletedCount} items have been deleted.`,
          variant: 'default',
        });
      }

      onSuccess?.();
      onOpenChange(false);
    },
    onError: () => {
      toast({
        title: 'Error',
        description: 'An error occurred while deleting the items.',
        variant: 'destructive',
      });
    },
  });

  return (
    <Dialog {...props} open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isDocument ? <>Delete Documents</> : <>Delete Templates</>}</DialogTitle>

          <DialogDescription>
            {isDocument
              ? envelopeIds.length === 1
                ? 'You are about to delete the selected document.'
                : `You are about to delete ${envelopeIds.length} documents.`
              : envelopeIds.length === 1
                ? 'You are about to delete the selected template.'
                : `You are about to delete ${envelopeIds.length} templates.`}
          </DialogDescription>
        </DialogHeader>

        <Alert variant="warning">
          <AlertDescription>
            <p>
              Please note that this action is <strong>irreversible</strong>.
            </p>

            <p className="mt-1">Once confirmed, the following will occur:</p>

            <ul className="mt-0.5 list-inside list-disc">
              {isDocument ? (
                <>
                  <li>Selected documents will be permanently deleted</li>
                  <li>Pending documents will have their signing process cancelled</li>
                  <li>All recipients will be notified</li>
                </>
              ) : (
                <>
                  <li>Selected templates will be permanently deleted</li>
                  <li>Direct links associated with templates will be removed</li>
                </>
              )}
            </ul>
          </AlertDescription>
        </Alert>

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>

          <Button
            onClick={(e) => {
              e.preventDefault();
              void bulkDeleteEnvelopes({ envelopeIds });
            }}
            loading={isPending}
            variant="destructive"
          >
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
