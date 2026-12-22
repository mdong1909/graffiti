import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { Button } from "@graffiti/ui/primitives/button";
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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { Notice } from "@graffiti/ui/primitives/notice";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { UAParser } from "ua-parser-js";
import { z } from "zod";

import { authClient } from "../auth/auth-client";
import { PasskeyProofForm } from "./passkey-proof-form";

import shared from "../ui/dialogs.module.css";
import classes from "./passkey-create-dialog.module.css";

export type PasskeyCreateDialogProps = {
  trigger?: React.ReactNode;
  onSuccess?: () => Promise<void> | void;
} & Omit<DialogProps, "children">;

const ZCreatePasskeyFormSchema = z.object({
  passkeyName: ZNameSchema,
});

type TCreatePasskeyFormSchema = z.infer<typeof ZCreatePasskeyFormSchema>;

const parser = new UAParser();

const extractDefaultPasskeyName = () => {
  if (!window || !window.navigator) {
    return;
  }

  parser.setUA(window.navigator.userAgent);

  const result = parser.getResult();
  const operatingSystem = result.os.name;
  const browser = result.browser.name;

  let passkeyName = "";

  if (operatingSystem && browser) {
    passkeyName = `${browser} (${operatingSystem})`;
  }

  return passkeyName;
};

export const PasskeyCreateDialog = ({ trigger, onSuccess, ...props }: PasskeyCreateDialogProps) => {
  const [open, setOpen] = useState(false);
  const [isProved, setIsProved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm<TCreatePasskeyFormSchema>({
    resolver: zodResolver(ZCreatePasskeyFormSchema),
    defaultValues: {
      passkeyName: "",
    },
  });

  const onFormSubmit = async ({ passkeyName }: TCreatePasskeyFormSchema) => {
    setFormError(null);

    const { error } = await authClient.passkey.addPasskey({
      name: passkeyName,
    });

    if (error) {
      // The browser reports a dismissed prompt as a cancelled registration.
      const code = "code" in error ? error.code : undefined;

      if (code === "ERROR_CEREMONY_ABORTED") {
        return;
      }

      // Each proof adds one passkey and runs out after a few minutes.
      if (code === "CONFIRMATION_REQUIRED") {
        setIsProved(false);

        return;
      }

      setFormError(code ?? "UNKNOWN");

      return;
    }

    await onSuccess?.();

    setOpen(false);
  };

  const onOpenChange = (value: boolean) => {
    if (form.formState.isSubmitting) {
      return;
    }

    if (value) {
      form.reset({
        passkeyName: extractDefaultPasskeyName(),
      });

      setFormError(null);
      setIsProved(false);
    }

    setOpen(value);
  };

  return (
    <Dialog {...props} open={open} onOpenChange={onOpenChange}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild={true}>
        {trigger ?? (
          <Button variant="secondary">
            <KeyIcon size={20} className={classes.triggerIcon} />
            Add passkey
          </Button>
        )}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>{isProved ? "Add passkey" : "Confirm it's you"}</DialogTitle>

          <DialogDescription className={shared.spaced}>
            {isProved
              ? "Passkeys allow you to sign in and authenticate using biometrics, password managers, etc."
              : "Anyone with a passkey for your account can sign in and sign contracts as you, so we check first."}
          </DialogDescription>
        </DialogHeader>

        {isProved ? (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onFormSubmit)}>
              <fieldset className={shared.form} disabled={form.formState.isSubmitting}>
                <FormField
                  control={form.control}
                  name="passkeyName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Passkey name</FormLabel>
                      <FormControl>
                        <Input placeholder="eg. Mac" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Notice tone="neutral">
                  <p>
                    When you click continue, you will be prompted to add the first available
                    authenticator on your system.
                  </p>

                  <p>
                    If you do not want to use the authenticator prompted, you can close it, which
                    will then display the next available authenticator.
                  </p>
                </Notice>

                {formError && (
                  <Notice
                    tone="danger"
                    title={
                      formError === "InvalidStateError"
                        ? "Passkey creation cancelled due to one of the following reasons:"
                        : undefined
                    }
                  >
                    {match(formError)
                      .with("ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED", () => (
                        <>This passkey has already been registered.</>
                      ))
                      .with("InvalidStateError", () => (
                        <ul className={classes.reasons}>
                          <li>Cancelled by user</li>
                          <li>Passkey already exists for the provided authenticator</li>
                          <li>Exceeded timeout</li>
                        </ul>
                      ))
                      .otherwise(() => (
                        <>Something went wrong. Please try again or contact support.</>
                      ))}
                  </Notice>
                )}

                <DialogFooter>
                  <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>

                  <Button type="submit" loading={form.formState.isSubmitting}>
                    Continue
                  </Button>
                </DialogFooter>
              </fieldset>
            </form>
          </Form>
        ) : (
          <PasskeyProofForm onProved={() => setIsProved(true)} onCancel={() => setOpen(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
};
