import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZExternal2FAEndpointDataSchema } from "@graffiti/shared/types/external-2fa-endpoint.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/providers/team";

import { External2FAEndpointTestButton } from "../general/external-2fa-endpoint-test-button";
import { WebhookSigningSecret } from "../general/webhook-signing-secret";

import classes from "./dialogs.module.css";

type TCreateExternal2FAEndpointFormSchema = z.infer<typeof ZExternal2FAEndpointDataSchema>;

export type External2FAEndpointCreateDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
};

export const External2FAEndpointCreateDialog = ({
  open,
  onOpenChange,
  onCreated,
}: External2FAEndpointCreateDialogProps) => {
  const team = useCurrentTeam();
  const fate = useFateClient();

  const [createdSecret, setCreatedSecret] = useState<string | null>(null);

  const form = useForm<TCreateExternal2FAEndpointFormSchema>({
    resolver: zodResolver(ZExternal2FAEndpointDataSchema),
    defaultValues: {
      webhookUrl: "",
    },
  });

  const onSubmit = async ({ webhookUrl }: TCreateExternal2FAEndpointFormSchema) => {
    try {
      const { secret } = await unwrapMutation(
        fate.mutations.external2faEndpoint.create({
          input: {
            teamId: team.id,
            webhookUrl,
          },
          view: CREATED_ENDPOINT_SELECTION,
        }),
      );

      setCreatedSecret(secret);
      onCreated();
    } catch (error_) {
      const error = AppError.parseError(error_);

      if (error.code === AppErrorCode.WEBHOOK_HTTPS_REQUIRED) {
        form.setError("webhookUrl", { message: "The URL must use HTTPS." });

        return;
      }

      form.setError("root", {
        message: "We could not set up the endpoint. Please try again later.",
      });
    }
  };

  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);

    if (open) {
      setCreatedSecret(null);
    }
  }

  useEffect(() => {
    if (open) {
      form.reset();
    }
  }, [open, form]);

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => !form.formState.isSubmitting && onOpenChange(value)}
    >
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
              <DialogTitle>Signing secret</DialogTitle>

              <DialogDescription>
                Copy it now to verify requests. You won't be able to see it again.
              </DialogDescription>
            </DialogHeader>

            <WebhookSigningSecret secret={createdSecret} />

            <DialogFooter>
              <External2FAEndpointTestButton />

              <Button type="button" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Set up external 2FA codes</DialogTitle>

              <DialogDescription>
                We'll send each code to this URL so you can pass it on to the recipient.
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
                        <FormLabel required>Endpoint URL</FormLabel>

                        <FormControl>
                          <Input placeholder="https://" {...field} />
                        </FormControl>

                        <FormDescription>
                          Must use HTTPS and respond within 5 seconds.
                        </FormDescription>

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
                      Continue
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

const CREATED_ENDPOINT_SELECTION = {
  id: true,
  secret: true,
} as const;
