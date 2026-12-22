import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { isWebhookDocumentEventType } from "@graffiti/shared/types/webhook-event.ts";
import { ZWebhookDataSchema } from "@graffiti/shared/types/webhook-request.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import type { DialogProps } from "@graffiti/ui/primitives/dialog";
import {
  Dialog,
  DialogClose,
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { Switch } from "@graffiti/ui/primitives/switch";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { WebhookView } from "~/client/webhook/views";
import { useCurrentTeam } from "~/providers/team";

import { WebhookMultiSelectCombobox } from "../general/webhook-multiselect-combobox";

import classes from "./dialogs.module.css";

type TEditWebhookFormSchema = z.infer<typeof ZWebhookDataSchema>;

export type WebhookEditDialogProps = {
  trigger?: React.ReactNode;
  webhook: {
    id: string;
    webhookUrl: string;
    events: ReadonlyArray<string>;
    enabled: boolean;
  };
} & Omit<DialogProps, "children">;

export const WebhookEditDialog = ({ trigger, webhook, ...props }: WebhookEditDialogProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();

  const [open, setOpen] = useState(false);
  const updated = useFlash();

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

      updated.flash();
    } catch (error_) {
      const error = AppError.parseError(error_);

      if (error.code === AppErrorCode.WEBHOOK_HTTPS_REQUIRED) {
        form.setError("webhookUrl", { message: "The URL must use HTTPS." });

        return;
      }

      form.setError("root", {
        message: "We encountered an error while updating the webhook. Please try again later.",
      });
    }
  };

  const onOpenChange = (value: boolean) => {
    if (form.formState.isSubmitting) {
      return;
    }

    form.clearErrors("root");
    setOpen(value);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} {...props}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
        {trigger}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Edit webhook</DialogTitle>
          <DialogDescription>{webhook.id}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <fieldset
              className={cn(classes.form, classes.formLoose)}
              disabled={form.formState.isSubmitting}
            >
              <div className={classes.splitRow}>
                <FormField
                  control={form.control}
                  name="webhookUrl"
                  render={({ field }) => (
                    <FormItem className={classes.grow}>
                      <FormLabel required>Webhook URL</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>

                      <FormDescription>
                        The HTTPS URL for Graffiti to send webhook events to.
                      </FormDescription>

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
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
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
                  <FormItem className={classes.stackSm}>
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
                {form.formState.errors.root?.message && (
                  <div className={classes.grow}>
                    <ControlNote>{form.formState.errors.root.message}</ControlNote>
                  </div>
                )}

                <DialogClose asChild>
                  <Button variant="secondary">Close</Button>
                </DialogClose>

                <Button type="submit" loading={form.formState.isSubmitting}>
                  {updated.isOn && <CheckIcon size={16} className={classes.iconLeading} />}
                  {updated.isOn ? "Updated" : "Update"}
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
