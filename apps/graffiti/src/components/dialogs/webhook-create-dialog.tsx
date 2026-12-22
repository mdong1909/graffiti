import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZWebhookDataSchema } from "@graffiti/shared/types/webhook-request.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import type { DialogProps } from "@graffiti/ui/primitives/dialog";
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { Switch } from "@graffiti/ui/primitives/switch";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/providers/team";

import { WebhookMultiSelectCombobox } from "../general/webhook-multiselect-combobox";
import { WebhookSigningSecret } from "../general/webhook-signing-secret";

import classes from "./dialogs.module.css";

type TCreateWebhookFormSchema = z.infer<typeof ZWebhookDataSchema>;

export type WebhookCreateDialogProps = {
  trigger?: React.ReactNode;
  /**
   * Runs once the webhook exists, to reload the list it belongs in.
   */
  onCreated?: () => void;
} & Omit<DialogProps, "children">;

export const WebhookCreateDialog = ({ trigger, onCreated, ...props }: WebhookCreateDialogProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();

  const [open, setOpen] = useState(false);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);

  const form = useForm<TCreateWebhookFormSchema>({
    resolver: zodResolver(ZWebhookDataSchema),
    values: {
      webhookUrl: "",
      events: [],
      enabled: true,
    },
  });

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
      const { secret } = await unwrapMutation(
        fate.mutations.webhook.create({
          input: {
            teamId: team.id,
            enabled,
            events,
            webhookUrl,
          },
          view: CREATED_WEBHOOK_SELECTION,
        }),
      );

      setCreatedSecret(secret);
      onCreated?.();
    } catch (error_) {
      const error = AppError.parseError(error_);

      if (error.code === AppErrorCode.WEBHOOK_HTTPS_REQUIRED) {
        form.setError("webhookUrl", { message: "The URL must use HTTPS." });

        return;
      }

      form.setError("root", {
        message: "An error occurred while creating the webhook. Please try again.",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} {...props}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
        {trigger ?? <Button className={classes.noShrink}>Create Webhook</Button>}
      </DialogTrigger>

      <DialogContent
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
                We sign each request the Standard Webhooks way, so you can verify it came from
                Graffiti.
              </DialogDescription>
            </DialogHeader>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)}>
                <fieldset className={classes.form} disabled={form.formState.isSubmitting}>
                  <div className={classes.splitRow}>
                    <FormField
                      control={form.control}
                      name="webhookUrl"
                      render={({ field }) => (
                        <FormItem className={classes.grow}>
                          <FormLabel required>Webhook URL</FormLabel>
                          <FormControl>
                            <Input placeholder="https://" {...field} />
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

const CREATED_WEBHOOK_SELECTION = {
  id: true,
  secret: true,
} as const;
