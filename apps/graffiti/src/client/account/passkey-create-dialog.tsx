import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Stack, TextInput } from "@mantine/core";
import { FingerprintIcon, KeyIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { UAParser } from "ua-parser-js";
import { z } from "zod";

import { authClient } from "../auth/auth-client";
import { DialogTrigger } from "../ui/dialog-trigger";
import { PasskeyProofForm } from "./passkey-proof-form";

import classes from "./passkey-create-dialog.module.css";

export type PasskeyCreateDialogProps = {
  trigger?: React.ReactNode;
  onSuccess?: () => Promise<void> | void;
};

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

export const PasskeyCreateDialog = ({ trigger, onSuccess }: PasskeyCreateDialogProps) => {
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
    <>
      <DialogTrigger onOpen={() => onOpenChange(true)}>
        {trigger ?? (
          <Button variant="default" leftSection={<KeyIcon size={20} />}>
            Add passkey
          </Button>
        )}
      </DialogTrigger>

      <Dialog
        opened={open}
        onClose={() => onOpenChange(false)}
        icon={FingerprintIcon}
        title={isProved ? "Add passkey" : "Confirm it's you"}
        description={
          isProved
            ? "Passkeys allow you to sign in and authenticate using biometrics, password managers, etc."
            : "Anyone with a passkey for your account can sign in and sign contracts as you, so we check first."
        }
        // Proving who you are is a form of its own, so the dialog is one only after it.
        onSubmit={isProved ? form.handleSubmit(onFormSubmit) : undefined}
        footer={
          isProved && (
            <>
              <Button type="button" variant="default" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>

              <LoadingButton
                type="submit"
                loading={form.formState.isSubmitting}
                loadingLabel="Creating…"
              >
                Continue
              </LoadingButton>
            </>
          )
        }
      >
        {isProved ? (
          <FormSection>
            <Fieldset variant="unstyled" disabled={form.formState.isSubmitting}>
              <Stack gap="md">
                <Controller
                  control={form.control}
                  name="passkeyName"
                  render={({ field, fieldState }) => (
                    <TextInput
                      label="Passkey name"
                      withAsterisk
                      error={fieldState.error?.message}
                      placeholder="eg. Mac"
                      {...field}
                    />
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
              </Stack>
            </Fieldset>
          </FormSection>
        ) : (
          <PasskeyProofForm onProved={() => setIsProved(true)} onCancel={() => setOpen(false)} />
        )}
      </Dialog>
    </>
  );
};
