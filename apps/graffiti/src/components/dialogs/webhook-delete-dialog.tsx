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
import { Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useCurrentTeam } from '~/providers/team';
import classes from './dialogs.module.css';

export type WebhookDeleteDialogProps = {
  webhook: {
    id: string;
    webhookUrl: string;
  };
  onDelete?: () => void;
  children: React.ReactNode;
};

export const WebhookDeleteDialog = ({ webhook, children }: WebhookDeleteDialogProps) => {
  const { toast } = useToast();
  const fate = useFateClient();
  const team = useCurrentTeam();

  const [open, setOpen] = useState(false);

  const deleteMessage = `delete ${webhook.webhookUrl}`;

  const ZDeleteWebhookFormSchema = z.object({
    webhookUrl: z.literal(deleteMessage, {
      error: `You must enter '${deleteMessage}' to proceed`,
    }),
  });

  type TDeleteWebhookFormSchema = z.infer<typeof ZDeleteWebhookFormSchema>;

  const form = useForm<TDeleteWebhookFormSchema>({
    resolver: zodResolver(ZDeleteWebhookFormSchema),
    values: {
      webhookUrl: '',
    },
  });

  const onSubmit = async () => {
    try {
      await unwrapMutation(
        fate.mutations.webhook.delete({
          input: {
            teamId: team.id,
            id: webhook.id,
          },
          delete: true,
        }),
      );

      toast({
        title: 'Webhook deleted',
        description: 'The webhook has been successfully deleted.',
        duration: 5000,
      });

      setOpen(false);
    } catch {
      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to delete it. Please try again later.',
        variant: 'destructive',
        duration: 5000,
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
      <DialogTrigger asChild>{children ?? <Button variant="destructive">Delete</Button>}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete Webhook</DialogTitle>

          <DialogDescription>
            Please note that this action is irreversible. Once confirmed, your webhook will be permanently deleted.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <fieldset className={classes.form} disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="webhookUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Confirm by typing:{' '}
                      <Text span fw={600} size="sm" className={classes.danger}>
                        {deleteMessage}
                      </Text>
                    </FormLabel>
                    <FormControl>
                      <Input type="text" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button
                  type="submit"
                  variant="destructive"
                  disabled={!form.formState.isValid}
                  loading={form.formState.isSubmitting}
                >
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
