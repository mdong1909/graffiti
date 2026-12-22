import type { TAdminTagType } from '@graffiti/lib/types/admin-tags';
import type { TAdminTagData, TAdminTagSubject, TCreateAdminTagInput } from '@graffiti/lib/types/admin/tags';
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
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { AdminTagView } from '~/client/admin/tags-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

import { AdminTagForm } from '../forms/admin-tag-form';
import classes from './dialogs.module.css';

export type AdminTagCreateDialogProps = {
  subject: TAdminTagSubject;
  /**
   * Reloads the subject's tags.
   */
  onCreated: () => Promise<void>;
  defaultType: TAdminTagType;
  showTypeField?: boolean;
  trigger?: React.ReactNode;
};

export const AdminTagCreateDialog = ({
  subject,
  onCreated,
  defaultType,
  showTypeField = true,
  trigger,
}: AdminTagCreateDialogProps) => {
  const { toast } = useToast();

  const fate = useFateClient();

  const [open, setOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);

  const onFormSubmit = async (data: TAdminTagData) => {
    setIsPending(true);

    try {
      const input: TCreateAdminTagInput =
        subject.type === 'user'
          ? {
              userId: subject.userId,
              type: data.type,
              description: data.description,
            }
          : {
              teamId: subject.teamId,
              type: data.type,
              description: data.description,
            };

      await unwrapMutation(
        fate.mutations.adminTag.create({
          input,
          view: AdminTagView,
        }),
      );

      await onCreated();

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
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" size="sm" className={classes.noShrink}>
            <PlusIcon size={16} className={classes.iconLeading} />
            Add tag
          </Button>
        )}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Add tag</DialogTitle>

          <DialogDescription>
            {subject.type === 'team' ? <>Add a tag to this team.</> : <>Add a tag to this user.</>}
          </DialogDescription>
        </DialogHeader>

        <AdminTagForm
          defaultValues={{
            type: defaultType,
            description: '',
          }}
          showTypeField={showTypeField}
          onFormSubmit={onFormSubmit}
          formSubmitTrigger={
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>

              <Button type="submit" loading={isPending}>
                Add tag
              </Button>
            </DialogFooter>
          }
        />
      </DialogContent>
    </Dialog>
  );
};
