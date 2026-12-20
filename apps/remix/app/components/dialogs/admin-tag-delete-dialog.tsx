import { trpc } from '@documenso/trpc/react';
import type { TGetAdminTagsResponse } from '@documenso/trpc/server/admin-router/tags/get-admin-tags.types';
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

import { AdminTagTypeBadge } from '~/components/general/admin-tag-type-badge';

export type AdminTagDeleteDialogProps = {
  tag: Pick<TGetAdminTagsResponse[number], 'id' | 'type' | 'description' | 'organisationId' | 'adminRule'>;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export const AdminTagDeleteDialog = ({
  tag,
  trigger,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: AdminTagDeleteDialogProps) => {
  const { toast } = useToast();

  const trpcUtils = trpc.useUtils();

  const [internalOpen, setInternalOpen] = useState(false);

  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;

  const { mutate: deleteTag, isPending: isDeleting } = trpc.admin.tag.delete.useMutation({
    onSuccess: async () => {
      await trpcUtils.admin.tag.invalidate();

      toast({
        title: 'Success',
        duration: 5000,
      });

      setOpen(false);
    },
    onError: () => {
      toast({
        title: 'Something went wrong',
        variant: 'destructive',
        duration: 10_000,
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={(value) => !isDeleting && setOpen(value)}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription className="mt-4">
            {tag.organisationId ? (
              <>You are about to remove the following tag from this organisation.</>
            ) : (
              <>You are about to remove the following tag from this user.</>
            )}{' '}
            {tag.adminRule ? (
              <>The rule that added it can add it again the next time it matches.</>
            ) : (
              <>This can't be undone.</>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-start gap-2 rounded-lg border p-4 text-sm">
          <AdminTagTypeBadge type={tag.type} />

          <span className="whitespace-pre-wrap text-foreground [overflow-wrap:anywhere]">{tag.description}</span>
        </div>

        <fieldset disabled={isDeleting}>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>

            <Button
              type="button"
              variant="destructive"
              loading={isDeleting}
              onClick={() => deleteTag({ tagId: tag.id })}
            >
              Remove tag
            </Button>
          </DialogFooter>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
};
