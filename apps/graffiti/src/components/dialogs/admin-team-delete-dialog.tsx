import { AppError } from '@graffiti/lib/errors/app-error';
import { logger } from '@graffiti/lib/utils/logger';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import { Checkbox } from '@graffiti/ui/primitives/checkbox';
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
import { useEffect, useState } from 'react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { AdminResultView } from '~/client/admin/teams-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

export type AdminTeamDeleteDialogProps = {
  teamId: number;
  teamName: string;
  trigger?: React.ReactNode;
};

export const AdminTeamDeleteDialog = ({ teamId, teamName, trigger }: AdminTeamDeleteDialogProps) => {
  const [open, setOpen] = useState(false);

  const { toast } = useToast();

  const deleteMessage = `delete ${teamName}`;

  const ZAdminDeleteTeamFormSchema = z.object({
    teamName: z.literal(deleteMessage, {
      message: `You must enter '${deleteMessage}' to proceed`,
    }),
    sendEmailToOwner: z.boolean(),
  });

  type TAdminDeleteTeamFormSchema = z.infer<typeof ZAdminDeleteTeamFormSchema>;

  const form = useForm<TAdminDeleteTeamFormSchema>({
    resolver: zodResolver(ZAdminDeleteTeamFormSchema),
    defaultValues: {
      teamName: '',
      sendEmailToOwner: true,
    },
  });

  const fate = useFateClient();

  const onFormSubmit = async (values: TAdminDeleteTeamFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.adminTeam.delete({
          input: {
            teamId,
            teamName,
            sendEmailToOwner: values.sendEmailToOwner,
          },
          view: AdminResultView,
        }),
      );

      toast({
        title: 'Deletion scheduled',
        description: 'The team will be deleted in the background. Documents will be orphaned, not deleted.',
        duration: 7500,
      });

      setOpen(false);
    } catch (error_) {
      const error = AppError.parseError(error_);
      logger.error(error);

      toast({
        title: 'An error occurred',
        description: 'We encountered an error while attempting to delete this team. Please try again later.',
        variant: 'destructive',
        duration: 10_000,
      });
    }
  };

  useEffect(() => {
    if (!open) {
      form.reset();
    }
  }, [open, form]);

  return (
    <Dialog open={open} onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}>
      <DialogTrigger asChild>{trigger ?? <Button variant="destructive">Delete</Button>}</DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Delete team</DialogTitle>

          <DialogDescription>
            You are about to delete <span className="font-semibold">{teamName}</span>. This action is not reversible.
            All documents will be orphaned to the deleted-account service account.
          </DialogDescription>
        </DialogHeader>

        <Alert variant="destructive">
          <AlertDescription>
            The deletion will run in the background, and can take up to a few minutes to complete. Do not re-run this
            deletion.
          </AlertDescription>
        </Alert>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset className="flex h-full flex-col space-y-4" disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="teamName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Confirm by typing <span className="text-destructive">{deleteMessage}</span>
                    </FormLabel>
                    <FormControl>
                      <Input className="bg-background" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="sendEmailToOwner"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                    <FormControl>
                      <Checkbox
                        id="admin-delete-team-send-email"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>

                    <label
                      htmlFor="admin-delete-team-send-email"
                      className="font-normal text-muted-foreground text-sm leading-snug"
                    >
                      Email the team owner to notify them of the deletion.
                    </label>
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button type="submit" variant="destructive" loading={form.formState.isSubmitting}>
                  Delete
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
