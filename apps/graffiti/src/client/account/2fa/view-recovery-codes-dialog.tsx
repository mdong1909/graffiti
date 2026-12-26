import { downloadFile } from "@graffiti/client/download-file.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, PasswordInput } from "@mantine/core";
import { KeyIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { DialogTrigger } from "~/client/ui/dialog-trigger";

import { authClient } from "../../auth/auth-client";
import { RecoveryCodeList } from "./recovery-code-list";

const ZViewRecoveryCodesForm = z.object({
  password: z.string().min(1, { message: "Password is required" }),
});

export type TViewRecoveryCodesForm = z.infer<typeof ZViewRecoveryCodesForm>;

export const ViewRecoveryCodesDialog = () => {
  const [isOpen, setIsOpen] = useState(false);

  const [recoveryCodes, setRecoveryCodes] = useState<Array<string> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<TViewRecoveryCodesForm>({
    defaultValues: {
      password: "",
    },
    resolver: zodResolver(ZViewRecoveryCodesForm),
  });

  const onFormSubmit = async ({ password }: TViewRecoveryCodesForm) => {
    setError(null);

    const { data, error: generateError } = await authClient.twoFactor.generateBackupCodes({
      password,
    });

    if (generateError || !data) {
      setError(generateError?.code ?? "UNKNOWN");

      return;
    }

    setRecoveryCodes(data.backupCodes);
  };

  const downloadRecoveryCodes = () => {
    if (recoveryCodes) {
      const blob = new Blob([recoveryCodes.join("\n")], {
        type: "text/plain",
      });

      downloadFile({
        filename: "graffiti-2FA-recovery-codes.txt",
        data: blob,
      });
    }
  };

  const onClose = () => setIsOpen(false);

  return (
    <>
      <DialogTrigger onOpen={() => setIsOpen(true)}>
        <Button variant="default" size="xs">
          Generate
        </Button>
      </DialogTrigger>

      {recoveryCodes ? (
        <Dialog
          opened={isOpen}
          onClose={onClose}
          size="md"
          icon={KeyIcon}
          title="Recovery Codes"
          description="Your new recovery codes are listed below. Please store them in a safe place."
          footer={
            <>
              <Button variant="default" onClick={onClose}>
                Close
              </Button>
              <Button onClick={downloadRecoveryCodes}>Download</Button>
            </>
          }
        >
          <FormSection>
            <RecoveryCodeList recoveryCodes={recoveryCodes} />
          </FormSection>
        </Dialog>
      ) : (
        <Dialog
          opened={isOpen}
          onClose={onClose}
          size="md"
          icon={KeyIcon}
          title="View Recovery Codes"
          description="Enter your password to generate a new set of recovery codes. Any codes you have now will stop working."
          onSubmit={form.handleSubmit(onFormSubmit)}
          error={error && getErrorMessage(error)}
          footer={
            <>
              <Button variant="default" disabled={form.formState.isSubmitting} onClick={onClose}>
                Cancel
              </Button>
              <LoadingButton
                type="submit"
                loading={form.formState.isSubmitting}
                loadingLabel="Generating…"
              >
                Generate
              </LoadingButton>
            </>
          }
        >
          <FormSection>
            <Fieldset variant="unstyled" disabled={form.formState.isSubmitting}>
              <Controller
                name="password"
                control={form.control}
                render={({ field, fieldState }) => (
                  <PasswordInput
                    label="Password"
                    error={fieldState.error?.message}
                    autoComplete="current-password"
                    {...field}
                  />
                )}
              />
            </Fieldset>
          </FormSection>
        </Dialog>
      )}
    </>
  );
};

const getErrorMessage = (code: string) =>
  code === "INVALID_PASSWORD"
    ? "Password is incorrect. Please try again."
    : "Something went wrong. Please try again or contact support.";
