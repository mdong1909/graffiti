import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { trpc } from '@graffiti/trpc/react';
import { ZCreateWebhookRequestSchema } from '@graffiti/trpc/server/webhook-router/schema';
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
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { WebhookMultiSelectCombobox } from '../general/webhook-multiselect-combobox';
import { WebhookSigningSecret } from '../general/webhook-signing-secret';

type TCreateWebhookFormSchema = z.infer<typeof ZCreateWebhookRequestSchema>;

export type WebhookCreateDialogProps = {
  trigger?: React.ReactNode;
} & Omit<DialogPrimitive.DialogProps, 'children'>;

export const WebhookCreateDialog = ({ trigger, ...props }: WebhookCreateDialogProps) => {
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);

  const form = useForm<TCreateWebhookFormSchema>({
    resolver: zodResolver(ZCreateWebhookRequestSchema),
    values: {
      webhookUrl: '',
      events: [],
      enabled: true,
    },
  });

  const { mutateAsync: createWebhook } = trpc.webhook.createWebhook.useMutation();

  const onOpenChange = (value: boolean) => {
    if (form.formState.isSubmitting) {
      return;
    }

    setOpen(value);

    if (!value) {
      form.reset();
      setCreatedSecret(null);
    }
  };

  const onSubmit = async ({ enabled, events, webhookUrl }: TCreateWebhookFormSchema) => {
    try {
      const { secret } = await createWebhook({
        enabled,
        events,
        webhookUrl,
      });

      setCreatedSecret(secret);
    } catch (error_) {
      const error = AppError.parseError(error_);

      if (error.code === AppErrorCode.WEBHOOK_HTTPS_REQUIRED) {
        form.setError('webhookUrl', { message: 'The URL must use HTTPS.' });

        return;
      }

      toast({
        title: 'Error',
        description: 'An error occurred while creating the webhook. Please try again.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} {...props}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
        {trigger ?? <Button className="flex-shrink-0">Create Webhook</Button>}
      </DialogTrigger>

      <DialogContent
        className="max-w-lg"
        position="center"
        onInteractOutside={(event) => {
          // The secret is shown once, so a stray click outside must not close the dialog.
          if (createdSecret) {
            event.preventDefault();
          }
        }}
      >
        {createdSecret ? (
          <>
            <DialogHeader>
              <DialogTitle>Webhook created</DialogTitle>

              <DialogDescription>
                Copy the signing secret now to verify requests. You won't be able to see it again.
              </DialogDescription>
            </DialogHeader>

            <WebhookSigningSecret secret={createdSecret} />

            <DialogFooter>
              <Button type="button" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Create webhook</DialogTitle>
              <DialogDescription>
                We sign each request the Standard Webhooks way, so you can verify it came from Graffiti.
              </DialogDescription>
            </DialogHeader>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)}>
                <fieldset className="flex h-full flex-col space-y-4" disabled={form.formState.isSubmitting}>
                  <div className="flex flex-col-reverse gap-4 md:flex-row">
                    <FormField
                      control={form.control}
                      name="webhookUrl"
                      render={({ field }) => (
                        <FormItem className="flex-1">
                          <FormLabel required>Webhook URL</FormLabel>
                          <FormControl>
                            <Input className="bg-background" placeholder="https://" {...field} />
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
                              <Switch
                                className="bg-background"
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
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
                    <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
                      Cancel
                    </Button>

                    <Button type="submit" loading={form.formState.isSubmitting}>
                      Create
                    </Button>
                  </DialogFooter>
                </fieldset>
              </form>
            </Form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
