import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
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

export type AdminRuleDeleteDialogProps = {
  ruleId: string;
  ruleName: string;
  trigger?: React.ReactNode;
  onDeleted?: () => Promise<void> | void;
};

export const AdminRuleDeleteDialog = ({ ruleId, ruleName, trigger, onDeleted }: AdminRuleDeleteDialogProps) => {
  const { toast } = useToast();

  const fate = useFateClient();

  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const onDelete = async () => {
    setIsDeleting(true);

    try {
      await unwrapMutation(
        fate.mutations.adminRule.delete({
          input: {
            ruleId,
          },
          view: AdminResultView,
        }),
      );

      toast({
        title: 'Rule deleted',
        description: `"${ruleName}" has been removed.`,
        duration: 5000,
      });

      setOpen(false);
      void onDeleted?.();
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'We were unable to delete the rule. Please try again.',
        variant: 'destructive',
        duration: 10_000,
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !isDeleting && setOpen(value)}>
      <DialogTrigger asChild>{trigger ?? <Button variant="destructive">Delete</Button>}</DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription className="mt-4">
            You are about to delete the following rule. Its match history will also be removed.
          </DialogDescription>
        </DialogHeader>

        <Alert variant="neutral">
          <AlertDescription className="truncate text-center font-semibold" title={ruleName}>
            {ruleName}
          </AlertDescription>
        </Alert>

        <fieldset disabled={isDeleting}>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>

            <Button type="button" variant="destructive" loading={isDeleting} onClick={onDelete}>
              Delete
            </Button>
          </DialogFooter>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
};
