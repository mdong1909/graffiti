import { EnvelopeType } from '@graffiti/db/enums';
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
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useFateClient } from 'react-fate';

import { useEnvelopeScreenRefresh } from '~/client/envelope/envelope-screen-refresh';
import { usePendingAction } from '~/client/envelope/use-pending-action';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useCurrentTeam } from '~/providers/team';
import classes from './dialogs.module.css';

export type EnvelopesBulkDeleteDialogProps = {
  envelopeIds: Array<string>;
  envelopeType: EnvelopeType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
} & Omit<DialogProps, 'children'>;

export const EnvelopesBulkDeleteDialog = ({
  envelopeIds,
  envelopeType,
  open,
  onOpenChange,
  onSuccess,
  ...props
}: EnvelopesBulkDeleteDialogProps) => {
  const { toast } = useToast();

  const fate = useFateClient();
  const team = useCurrentTeam();
  const refresh = useEnvelopeScreenRefresh();

  const isDocument = envelopeType === EnvelopeType.DOCUMENT;

  const [runBulkDelete, isPending] = usePendingAction(async () => {
    let result: { count: number; failedIds: Array<string> };

    try {
      result = await unwrapMutation(
        fate.mutations.envelope.bulkDelete({
          input: {
            teamId: team.id,
            envelopeIds,
          },
          view: BULK_RESULT_SELECTION,
        }),
      );
    } catch {
      toast({
        title: 'Error',
        description: 'An error occurred while deleting the items.',
        variant: 'destructive',
      });

      return;
    }

    await refresh();

    if (result.failedIds.length > 0) {
      toast({
        title: isDocument ? 'Documents partially deleted' : 'Templates partially deleted',
        description: `${result.count === 1 ? `${result.count} item deleted.` : `${result.count} items deleted.`} ${result.failedIds.length === 1 ? `${result.failedIds.length} item could not be deleted.` : `${result.failedIds.length} items could not be deleted.`}`,
        variant: 'destructive',
      });
    } else {
      toast({
        title: isDocument ? 'Documents deleted' : 'Templates deleted',
        description:
          result.count === 1 ? `${result.count} item has been deleted.` : `${result.count} items have been deleted.`,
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

            <p className={classes.spacedXs}>Once confirmed, the following will occur:</p>

            <ul className={classes.list}>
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
              void runBulkDelete();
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

const BULK_RESULT_SELECTION = {
  id: true,
  count: true,
  failedIds: true,
} as const;
