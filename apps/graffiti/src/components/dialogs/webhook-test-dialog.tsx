import {
  isWebhookDocumentEventType,
  WEBHOOK_DOCUMENT_EVENT_TYPES,
} from "@graffiti/shared/types/webhook-event.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { zodResolver } from "@hookform/resolvers/zod";
import { Text } from "@mantine/core";
import { useState } from "react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/providers/team";

import classes from "./dialogs.module.css";

export type WebhookTestDialogProps = {
  webhook: {
    id: string;
    webhookUrl: string;
    events: ReadonlyArray<string>;
  };
  children: React.ReactNode;
};

const ZTestWebhookFormSchema = z.object({
  event: z.enum(WEBHOOK_DOCUMENT_EVENT_TYPES),
});

type TTestWebhookFormSchema = z.infer<typeof ZTestWebhookFormSchema>;

export const WebhookTestDialog = ({ webhook, children }: WebhookTestDialogProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();

  const [open, setOpen] = useState(false);
  const [isQueued, setIsQueued] = useState(false);

  const events = webhook.events.filter(isWebhookDocumentEventType);

  const form = useForm<TTestWebhookFormSchema>({
    resolver: zodResolver(ZTestWebhookFormSchema),
    defaultValues: {
      event: events[0],
    },
  });

  const onSubmit = async ({ event }: TTestWebhookFormSchema) => {
    setIsQueued(false);

    try {
      await unwrapMutation(
        fate.mutations.webhook.test({
          input: {
            teamId: team.id,
            id: webhook.id,
            event,
          },
          view: TESTED_WEBHOOK_SELECTION,
        }),
      );

      setIsQueued(true);
    } catch {
      form.setError("root", {
        message: `We couldn't send the test webhook. Please try again.`,
      });
    }
  };

  const onOpenChange = (value: boolean) => {
    if (form.formState.isSubmitting) {
      return;
    }

    form.clearErrors("root");
    setIsQueued(false);
    setOpen(value);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
            <fieldset className={classes.form} disabled={form.formState.isSubmitting}>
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
                        {events.map((event) => (
                          <SelectItem key={event} value={event}>
                            {event}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className={classes.urlBox}>
                <Text component="h4" size="sm" fw={500} mb="xs">
                  Webhook URL
                </Text>
                <Text size="sm" c="dimmed" className={classes.breakAll}>
                  {webhook.webhookUrl}
                </Text>
              </div>

              <DialogFooter>
                {isQueued && (
                  <div className={classes.grow}>
                    <ControlNote tone="positive">
                      Test webhook queued. We'll send it to your endpoint shortly. Refresh the page
                      to see the response in the logs.
                    </ControlNote>
                  </div>
                )}

                {form.formState.errors.root?.message && (
                  <div className={classes.grow}>
                    <ControlNote>{form.formState.errors.root.message}</ControlNote>
                  </div>
                )}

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

const TESTED_WEBHOOK_SELECTION = {
  id: true,
} as const;
