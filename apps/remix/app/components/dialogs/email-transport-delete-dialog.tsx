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
  DialogTrigger,
} from '@documenso/ui/primitives/dialog';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { useState } from 'react';

export type EmailTransportDeleteDialogProps = {
  transportId: string;
  transportName: string;
  subscriptionClaimCount: number;
  organisationClaimCount: number;
  trigger: React.ReactNode;
};

export const EmailTransportDeleteDialog = ({
  transportId,
  transportName,
  subscriptionClaimCount,
  organisationClaimCount,
  trigger,
}: EmailTransportDeleteDialogProps) => {
  const { toast } = useToast();

  const [open, setOpen] = useState(false);

  const isInUse = subscriptionClaimCount + organisationClaimCount > 0;

  const { mutateAsync: deleteTransport, isPending } = trpc.admin.emailTransport.delete.useMutation({
    onSuccess: () => {
      toast({
        title: 'Transport deleted.',
      });

      setOpen(false);
    },
    onError: () => {
      toast({
        title: 'Failed to delete transport.',
        variant: 'destructive',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={(value) => !isPending && setOpen(value)}>
      <DialogTrigger asChild onClick={(e) => e.stopPropagation()}>
        {trigger}
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete Email Transport</DialogTitle>
          <DialogDescription>Are you sure you want to delete the following transport?</DialogDescription>
        </DialogHeader>

        <Alert variant="neutral">
          <AlertDescription className="text-center font-semibold">{transportName}</AlertDescription>
        </Alert>

        {isInUse && (
          <Alert variant="destructive">
            <AlertDescription>
              Warning, this email transport is currently being used by:
              <ul className="mt-2 list-disc pl-5">
                {subscriptionClaimCount > 0 && (
                  <li>
                    {subscriptionClaimCount === 1
                      ? `${subscriptionClaimCount} Subscription claim`
                      : `${subscriptionClaimCount} Subscription claims`}
                  </li>
                )}

                {organisationClaimCount > 0 && (
                  <li>
                    {organisationClaimCount === 1
                      ? `${organisationClaimCount} Organisation claim`
                      : `${organisationClaimCount} Organisation claims`}
                  </li>
                )}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={isPending}>
            Cancel
          </Button>

          <Button
            type="submit"
            variant="destructive"
            loading={isPending}
            onClick={async () => deleteTransport({ id: transportId })}
          >
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
