import type { TAdminTagType } from '@graffiti/lib/types/admin-tags';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { AdminResultView } from '~/client/admin/rules-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

import { AdminTagTypeBadge } from '~/components/general/admin-tag-type-badge';

export type AdminTagDeleteDialogProps = {
  tag: {
    id: string;
    type: TAdminTagType;
    description: string;
    organisationId: string | null;
    adminRuleId: string | null;
  };
  trigger?: React.ReactNode;
  /**
   * Reloads the list the tag was in.
   */
  onDeleted: () => Promise<void>;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export const AdminTagDeleteDialog = ({
  tag,
  trigger,
  onDeleted,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: AdminTagDeleteDialogProps) => {
  const { toast } = useToast();

  const fate = useFateClient();

  const [internalOpen, setInternalOpen] = useState(false);

  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;

  const [isDeleting, setIsDeleting] = useState(false);

  const onDelete = async () => {
    setIsDeleting(true);

    try {
      await unwrapMutation(
        fate.mutations.adminTag.delete({
          input: {
            tagId: tag.id,
          },
          view: AdminResultView,
        }),
      );

      await onDeleted();

      toast({
        title: 'Success',
        duration: 5000,
      });

      setOpen(false);
    } catch {
      toast({
        title: 'Something went wrong',
        variant: 'destructive',
        duration: 10_000,
      });
    } finally {
      setIsDeleting(false);
    }
  };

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
            {tag.adminRuleId ? (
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

            <Button type="button" variant="destructive" loading={isDeleting} onClick={onDelete}>
              Remove tag
            </Button>
          </DialogFooter>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
};
