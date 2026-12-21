import { WebhookTriggerEvents } from '@graffiti/db/enums';
import type { Webhook } from '@graffiti/db/types';
import { toFriendlyWebhookEventName } from '@graffiti/lib/universal/webhook/to-friendly-webhook-event-name';
import { trpc } from '@graffiti/trpc/react';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

export type WebhookTestDialogProps = {
  webhook: Pick<Webhook, 'id' | 'webhookUrl' | 'eventTriggers'>;
  children: React.ReactNode;
};

const ZTestWebhookFormSchema = z.object({
  event: z.nativeEnum(WebhookTriggerEvents),
});

type TTestWebhookFormSchema = z.infer<typeof ZTestWebhookFormSchema>;

export const WebhookTestDialog = ({ webhook, children }: WebhookTestDialogProps) => {
  const { toast } = useToast();

  const [open, setOpen] = useState(false);

  const { mutateAsync: testWebhook } = trpc.webhook.testWebhook.useMutation();

  const form = useForm<TTestWebhookFormSchema>({
    resolver: zodResolver(ZTestWebhookFormSchema),
    defaultValues: {
      event: webhook.eventTriggers[0],
    },
  });

  const onSubmit = async ({ event }: TTestWebhookFormSchema) => {
    try {
      await testWebhook({
        id: webhook.id,
        event,
      });

      toast({
        title: 'Test webhook queued',
        description: `We'll send it to your endpoint shortly. Refresh the page to see the response in the logs.`,
        duration: 5000,
      });

      setOpen(false);
    } catch {
      toast({
        title: 'Test webhook failed',
        description: `We couldn't send the test webhook. Please try again.`,
        variant: 'destructive',
        duration: 5000,
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Test Webhook</DialogTitle>

          <DialogDescription>
            Send a test webhook with sample data to verify your integration is working correctly.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <fieldset className="flex h-full flex-col space-y-4" disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="event"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Event Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select an event type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {webhook.eventTriggers.map((event) => (
                          <SelectItem key={event} value={event}>
                            {toFriendlyWebhookEventName(event)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="rounded-md border p-4">
                <h4 className="mb-2 font-medium text-sm">Webhook URL</h4>
                <p className="break-all text-muted-foreground text-sm">{webhook.webhookUrl}</p>
              </div>

              <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Close
                </Button>

                <Button type="submit" loading={form.formState.isSubmitting}>
                  Send
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
