import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Button, Fieldset, Input, TextInput } from "@mantine/core";
import { ShieldCheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type React from "react";
import { Controller } from "react-hook-form";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { z } from "zod";

import { CodeInput } from "~/client/ui/code-input";

/**
 * Schema for forms that accept a two factor code. Compose with `.extend()` or `.merge()`.
 */
export const ZTwoFactorCodeFieldSchema = z.object({
  totpCode: z.string().trim().optional(),
  backupCode: z.string().trim().optional(),
});

export type TTwoFactorCodeFieldSchema = z.infer<typeof ZTwoFactorCodeFieldSchema>;

export const hasTwoFactorCode = (data: TTwoFactorCodeFieldSchema) =>
  !!data.totpCode || !!data.backupCode;

type TwoFactorMethod = "totp" | "backup";

export type TwoFactorCodeDialogProps<T extends FieldValues> = {
  /** The form the code is for: its values include `totpCode` and `backupCode`. */
  form: UseFormReturn<T>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSubmitting?: boolean;
  submitLabel: React.ReactNode;
  /** What the submit button says while `isSubmitting`. */
  loadingLabel: string;

  /**
   * Called when the user submits the code. Typically the parent form's submit handler.
   */
  onSubmit: () => void;
};

/**
 * Collects a TOTP or backup code on top of an existing form, mirroring the
 * sign in and disable 2FA dialogs.
 */
export const TwoFactorCodeDialog = <T extends FieldValues & TTwoFactorCodeFieldSchema>({
  form,
  open,
  onOpenChange,
  isSubmitting,
  submitLabel,
  loadingLabel,
  onSubmit,
}: TwoFactorCodeDialogProps<T>) => {
  const [method, setMethod] = useState<TwoFactorMethod>("totp");

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- T is constrained to include the two-factor fields; react-hook-form cannot resolve paths through a generic.
  const totpCodeName = "totpCode" as Path<T>;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- T is constrained to include the two-factor fields; react-hook-form cannot resolve paths through a generic.
  const backupCodeName = "backupCode" as Path<T>;

  const onToggleMethod = () => {
    form.resetField(totpCodeName);
    form.resetField(backupCodeName);

    setMethod((current) => (current === "totp" ? "backup" : "totp"));
  };

  const onClose = () => {
    if (isSubmitting) {
      return;
    }

    form.resetField(totpCodeName);
    form.resetField(backupCodeName);
    setMethod("totp");
    onOpenChange(false);
  };

  return (
    <Dialog
      opened={open}
      onClose={onClose}
      icon={ShieldCheckIcon}
      title="Two-Factor Authentication"
      description={
        method === "totp"
          ? "Enter the code from your authenticator app to continue."
          : "Enter one of your backup codes to continue."
      }
      footer={
        <>
          <Button variant="default" disabled={isSubmitting} onClick={onToggleMethod}>
            {method === "totp" ? "Use Backup Code" : "Use Authenticator"}
          </Button>

          <LoadingButton loading={isSubmitting} loadingLabel={loadingLabel} onClick={onSubmit}>
            {submitLabel}
          </LoadingButton>
        </>
      }
    >
      <FormSection>
        <Fieldset variant="unstyled" disabled={isSubmitting}>
          {method === "totp" && (
            <Controller
              control={form.control}
              name={totpCodeName}
              render={({ field, fieldState }) => (
                <Input.Wrapper error={fieldState.error?.message}>
                  <CodeInput
                    {...field}
                    value={field.value ?? ""}
                    length={6}
                    autoFocus
                    aria-label="Authenticator code"
                  />
                </Input.Wrapper>
              )}
            />
          )}

          {method === "backup" && (
            <Controller
              control={form.control}
              name={backupCodeName}
              render={({ field, fieldState }) => (
                <TextInput
                  label="Backup Code"
                  error={fieldState.error?.message}
                  type="text"
                  autoComplete="off"
                  autoFocus
                  {...field}
                  value={field.value ?? ""}
                />
              )}
            />
          )}
        </Fieldset>
      </FormSection>
    </Dialog>
  );
};
