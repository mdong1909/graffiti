import { AppError } from '@graffiti/lib/errors/app-error';
import { ZCreateUserRequestSchema } from '@graffiti/lib/types/admin/user';
import { logger } from '@graffiti/lib/utils/logger';
import { Button } from '@graffiti/ui/primitives/button';
import type { DialogProps } from '@graffiti/ui/primitives/dialog';
import {
  Dialog,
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
import { useRouter } from '@void/react';
import { useEffect, useState } from 'react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { AdminUserView } from '~/client/admin/users-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import classes from './dialogs.module.css';

export type AdminUserCreateDialogProps = {
  trigger?: React.ReactNode;
} & Omit<DialogProps, 'children'>;

const ZFormSchema = ZCreateUserRequestSchema;

type TFormSchema = z.infer<typeof ZFormSchema>;

export const AdminUserCreateDialog = ({ trigger, ...props }: AdminUserCreateDialogProps) => {
  const { toast } = useToast();

  const [open, setOpen] = useState(false);

  const router = useRouter();

  const form = useForm<TFormSchema>({
    resolver: zodResolver(ZFormSchema),
    defaultValues: {
      email: '',
      name: '',
    },
  });

  const fate = useFateClient();

  const onFormSubmit = async (data: TFormSchema) => {
    try {
      const user = await unwrapMutation(
        fate.mutations.adminUser.create({
          input: data,
          view: AdminUserView,
        }),
      );

      await router.visit(`/admin/users/${user.id}`);

      setOpen(false);

      toast({
        title: 'Success',
        description: 'User created and welcome email sent',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      logger.error(error);

      toast({
        title: 'An error occurred',
        description: error.message || 'We encountered an error while creating the user. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  useEffect(() => {
    form.reset();
  }, [open, form]);

  return (
    <Dialog {...props} open={open} onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild={true}>
        {trigger ?? (
          <Button className={classes.noShrink} variant="secondary">
            Create User
          </Button>
        )}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Create User</DialogTitle>

          <DialogDescription>
            Create a new user. A welcome email will be sent with a link to set their password.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset className={classes.form} disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Email</FormLabel>
                    <FormControl>
                      <Input {...field} type="email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button type="submit" data-testid="dialog-create-user-button" loading={form.formState.isSubmitting}>
                  Create
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
