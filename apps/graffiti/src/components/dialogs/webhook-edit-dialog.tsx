import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { isWebhookDocumentEventType } from '@graffiti/lib/types/webhook-event';
import { ZWebhookDataSchema } from '@graffiti/lib/types/webhook-request';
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
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { Switch } from '@graffiti/ui/primitives/switch';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import type * as DialogPrimitive from '@radix-ui/react-dialog';
import { useState } from 'react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { WebhookView } from '~/client/webhook/views';
import { useCurrentTeam } from '~/providers/team';

import { WebhookMultiSelectCombobox } from '../general/webhook-multiselect-combobox';

type TEditWebhookFormSchema = z.infer<typeof ZWebhookDataSchema>;

export type WebhookEditDialogProps = {
  trigger?: React.ReactNode;
  webhook: {
    id: string;
    webhookUrl: string;
    events: ReadonlyArray<string>;
    enabled: boolean;
  };
} & Omit<DialogPrimitive.DialogProps, 'children'>;

export const WebhookEditDialog = ({ trigger, webhook, ...props }: WebhookEditDialogProps) => {
  const { toast } = useToast();
  const fate = useFateClient();
  const team = useCurrentTeam();

  const [open, setOpen] = useState(false);

  const form = useForm<TEditWebhookFormSchema>({
    resolver: zodResolver(ZWebhookDataSchema),
    values: {
      webhookUrl: webhook.webhookUrl,
      events: webhook.events.filter(isWebhookDocumentEventType),
      enabled: webhook.enabled,
    },
  });

  const onSubmit = async (data: TEditWebhookFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.webhook.edit({
          input: {
            teamId: team.id,
            id: webhook.id,
            data,
          },
          view: WebhookView,
        }),
      );

      toast({
        title: 'Webhook updated',
        description: 'The webhook has been updated successfully.',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      if (error.code === AppErrorCode.WEBHOOK_HTTPS_REQUIRED) {
        form.setError('webhookUrl', { message: 'The URL must use HTTPS.' });

        return;
      }

      toast({
        title: 'Failed to update webhook',
        description: 'We encountered an error while updating the webhook. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)} {...props}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
        {trigger}
      </DialogTrigger>

      <DialogContent className="max-w-lg" position="center">
        <DialogHeader>
          <DialogTitle>Edit webhook</DialogTitle>
          <DialogDescription>{webhook.id}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <fieldset className="flex h-full flex-col gap-y-6" disabled={form.formState.isSubmitting}>
              <div className="flex flex-col-reverse gap-4 md:flex-row">
                <FormField
                  control={form.control}
                  name="webhookUrl"
                  render={({ field }) => (
                    <FormItem className="flex-1">
                      <FormLabel required>Webhook URL</FormLabel>
                      <FormControl>
                        <Input className="bg-background" {...field} />
                      </FormControl>

                      <FormDescription>The HTTPS URL for Graffiti to send webhook events to.</FormDescription>

                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="enabled"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Enabled</FormLabel>

                      <div>
                        <FormControl>
                          <Switch className="bg-background" checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                      </div>

                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="events"
                render={({ field: { onChange, value } }) => (
                  <FormItem className="flex flex-col gap-2">
                    <FormLabel required>Events</FormLabel>
                    <FormControl>
                      <WebhookMultiSelectCombobox listValues={value} onChange={onChange} />
                    </FormControl>

                    <FormDescription>The events that will be sent to your URL.</FormDescription>

                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="secondary">Close</Button>
                </DialogClose>

                <Button type="submit" loading={form.formState.isSubmitting}>
                  Update
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
