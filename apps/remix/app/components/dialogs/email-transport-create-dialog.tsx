import { trpc } from '@documenso/trpc/react';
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

import { EmailTransportForm, emailTransportFormToConfig } from '../forms/email-transport-form';
import type { EmailTransportFormValues } from '../forms/email-transport-form';

export type EmailTransportCreateDialogProps = {
  trigger?: React.ReactNode;
};

export const EmailTransportCreateDialog = ({ trigger }: EmailTransportCreateDialogProps) => {
  const { toast } = useToast();

  const [open, setOpen] = useState(false);

  const { mutateAsync: createTransport, isPending } = trpc.admin.emailTransport.create.useMutation({
    onSuccess: () => {
      toast({
        title: 'Transport created.',
      });

      setOpen(false);
    },
    onError: (error) => {
      toast({
        title: 'Failed to create transport.',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const onFormSubmit = async (values: EmailTransportFormValues) => {
    await createTransport({
      name: values.name,
      fromName: values.fromName,
      fromAddress: values.fromAddress,
      config: emailTransportFormToConfig(values),
    });
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !isPending && setOpen(value)}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
        {trigger ?? <Button className="flex-shrink-0">Add transport</Button>}
      </DialogTrigger>

      <DialogContent className="scrollbar-hidden max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Email Transport</DialogTitle>
          <DialogDescription>Fill in the details to create a new email transport.</DialogDescription>
        </DialogHeader>

        <EmailTransportForm
          onFormSubmit={onFormSubmit}
          formSubmitTrigger={
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
                Cancel
              </Button>

              <Button type="submit" loading={isPending}>
                Create
              </Button>
            </DialogFooter>
          }
        />
      </DialogContent>
    </Dialog>
  );
};
