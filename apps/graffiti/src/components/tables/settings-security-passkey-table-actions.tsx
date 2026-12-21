import { ZNameSchema } from '@graffiti/lib/types/name';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { authClient } from '../../client/auth-client';

export type SettingsSecurityPasskeyTableActionsProps = {
  className?: string;
  passkeyId: string;
  passkeyName: string;
};

const ZUpdatePasskeySchema = z.object({
  name: ZNameSchema,
});

type TUpdatePasskeySchema = z.infer<typeof ZUpdatePasskeySchema>;

export const SettingsSecurityPasskeyTableActions = ({
  className,
  passkeyId,
  passkeyName,
}: SettingsSecurityPasskeyTableActionsProps) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isUpdateDialogOpen, setIsUpdateDialogOpen] = useState(false);

  const form = useForm<TUpdatePasskeySchema>({
    resolver: zodResolver(ZUpdatePasskeySchema),
    defaultValues: {
      name: passkeyName,
    },
  });

  const [isUpdatingPasskey, setIsUpdatingPasskey] = useState(false);
  const [isDeletingPasskey, setIsDeletingPasskey] = useState(false);

  const updatePasskey = async ({ name }: TUpdatePasskeySchema) => {
    setIsUpdatingPasskey(true);

    const { error } = await authClient.passkey.updatePasskey({
      id: passkeyId,
      name,
    });

    setIsUpdatingPasskey(false);

    if (error) {
      toast({
        title: 'Something went wrong',
        description: 'We are unable to update this passkey at the moment. Please try again later.',
        duration: 10_000,
        variant: 'destructive',
      });

      return;
    }

    await queryClient.invalidateQueries({ queryKey: ['passkeys'] });

    toast({
      title: 'Success',
      description: 'Passkey has been updated',
    });

    setIsUpdateDialogOpen(false);
  };

  const deletePasskey = async () => {
    setIsDeletingPasskey(true);

    const { error } = await authClient.passkey.deletePasskey({
      id: passkeyId,
    });

    setIsDeletingPasskey(false);

    if (error) {
      toast({
        title: 'Something went wrong',
        description: 'We are unable to remove this passkey at the moment. Please try again later.',
        duration: 10_000,
        variant: 'destructive',
      });

      return;
    }

    await queryClient.invalidateQueries({ queryKey: ['passkeys'] });

    toast({
      title: 'Success',
      description: 'Passkey has been removed',
    });

    setIsDeleteDialogOpen(false);
  };

  return (
    <div className={cn('flex justify-end space-x-2', className)}>
      <Dialog open={isUpdateDialogOpen} onOpenChange={(value) => !isUpdatingPasskey && setIsUpdateDialogOpen(value)}>
        <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
          <Button variant="outline">Edit</Button>
        </DialogTrigger>

        <DialogContent position="center">
          <DialogHeader>
            <DialogTitle>Update passkey</DialogTitle>

            <DialogDescription className="mt-4">
              You are currently updating the <strong>{passkeyName}</strong> passkey.
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(updatePasskey)}>
              <fieldset className="flex h-full flex-col" disabled={isUpdatingPasskey}>
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem className="w-full">
                      <FormLabel required>Name</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter className="mt-4">
                  <DialogClose asChild>
                    <Button type="button" variant="secondary">
                      Cancel
                    </Button>
                  </DialogClose>

                  <Button type="submit" loading={isUpdatingPasskey}>
                    Update
                  </Button>
                </DialogFooter>
              </fieldset>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteDialogOpen} onOpenChange={(value) => !isDeletingPasskey && setIsDeleteDialogOpen(value)}>
        <DialogTrigger onClick={(e) => e.stopPropagation()} asChild={true}>
          <Button variant="destructive">Delete</Button>
        </DialogTrigger>

        <DialogContent position="center">
          <DialogHeader>
            <DialogTitle>Delete passkey</DialogTitle>

            <DialogDescription className="mt-4">
              Are you sure you want to remove the <strong>{passkeyName}</strong> passkey?
            </DialogDescription>
          </DialogHeader>

          <fieldset disabled={isDeletingPasskey}>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  Cancel
                </Button>
              </DialogClose>

              <Button onClick={deletePasskey} variant="destructive" loading={isDeletingPasskey}>
                Delete
              </Button>
            </DialogFooter>
          </fieldset>
        </DialogContent>
      </Dialog>
    </div>
  );
};
