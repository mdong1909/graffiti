import { AppError } from '@graffiti/lib/errors/app-error';
import { ZNameSchema } from '@graffiti/lib/types/name';
import { ZTeamUrlSchema } from '@graffiti/lib/types/team-url';
import { logger } from '@graffiti/lib/utils/logger';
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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import type * as DialogPrimitive from '@radix-ui/react-dialog';
import { useRouter } from '@void/react';
import { useEffect, useState } from 'react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { AdminResultView } from '~/client/admin/teams-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

export type AdminTeamCreateDialogProps = {
  trigger?: React.ReactNode;
  ownerUserId: number;
} & Omit<DialogPrimitive.DialogProps, 'children'>;

const ZCreateAdminTeamFormSchema = z.object({
  name: ZNameSchema,
  url: ZTeamUrlSchema,
});

type TCreateAdminTeamFormSchema = z.infer<typeof ZCreateAdminTeamFormSchema>;

export const AdminTeamCreateDialog = ({ trigger, ownerUserId, ...props }: AdminTeamCreateDialogProps) => {
  const { toast } = useToast();

  const [open, setOpen] = useState(false);

  const router = useRouter();

  const form = useForm({
    resolver: zodResolver(ZCreateAdminTeamFormSchema),
    defaultValues: {
      name: '',
      url: '',
    },
  });

  const fate = useFateClient();

  const onFormSubmit = async ({ name, url }: TCreateAdminTeamFormSchema) => {
    try {
      const team = await unwrapMutation(
        fate.mutations.adminTeam.create({
          input: {
            ownerUserId,
            data: {
              name,
              url,
            },
          },
          view: AdminResultView,
        }),
      );

      await router.visit(`/admin/teams/${team.id}`);

      setOpen(false);

      toast({
        title: 'Success',
        description: 'Team created',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      logger.error(error);

      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to create a team. Please try again later.',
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
          <Button className="flex-shrink-0" variant="secondary">
            Create team
          </Button>
        )}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Create team</DialogTitle>

          <DialogDescription>Create a team owned by this user</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset className="flex h-full flex-col space-y-4" disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Team Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Team URL</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Alert variant="neutral">
                <AlertDescription className="mt-0">
                  You will need to configure any claims or subscription after creating this team
                </AlertDescription>
              </Alert>

              <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button type="submit" data-testid="dialog-create-team-button" loading={form.formState.isSubmitting}>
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
