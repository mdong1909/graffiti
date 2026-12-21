import type { TAdminTagType } from '@graffiti/lib/types/admin-tags';
import type { TAdminTagData } from '@graffiti/lib/types/admin/tags';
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

import { AdminTagView } from '~/client/admin/rules-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

import { AdminTagForm } from '../forms/admin-tag-form';

export type AdminTagUpdateDialogProps = {
  tag: {
    id: string;
    type: TAdminTagType;
    description: string;
  };
  showTypeField?: boolean;
  trigger?: React.ReactNode;
  /**
   * Reloads a list whose order depends on the tag, such as one sorted by when tags were updated.
   */
  onUpdated?: () => Promise<void>;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export const AdminTagUpdateDialog = ({
  tag,
  showTypeField = true,
  trigger,
  onUpdated,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: AdminTagUpdateDialogProps) => {
  const { toast } = useToast();

  const fate = useFateClient();

  const [internalOpen, setInternalOpen] = useState(false);

  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;

  const [isPending, setIsPending] = useState(false);

  const onFormSubmit = async (data: TAdminTagData) => {
    setIsPending(true);

    try {
      await unwrapMutation(
        fate.mutations.adminTag.update({
          input: {
            tagId: tag.id,
            data: {
              type: data.type,
              description: data.description,
            },
          },
          view: AdminTagView,
        }),
      );

      await onUpdated?.();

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
      setIsPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !isPending && setOpen(value)}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Edit tag</DialogTitle>

          <DialogDescription>Update the tag's details.</DialogDescription>
        </DialogHeader>

        <AdminTagForm
          defaultValues={{
            type: tag.type,
            description: tag.description,
          }}
          showTypeField={showTypeField}
          onFormSubmit={onFormSubmit}
          formSubmitTrigger={
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>

              <Button type="submit" loading={isPending}>
                Save changes
              </Button>
            </DialogFooter>
          }
        />
      </DialogContent>
    </Dialog>
  );
};
