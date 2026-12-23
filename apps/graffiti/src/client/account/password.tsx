import { useFlash } from "@graffiti/client/hooks/use-flash.ts";
import { ZCurrentPasswordSchema, ZPasswordSchema } from "@graffiti/shared/types/auth/password.ts";
import type { SessionState } from "@graffiti/shared/types/session-user.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, Group, Button, PasswordInput } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import type { z } from "zod";

import { authClient } from "../auth/auth-client";
import {
  hasTwoFactorCode,
  TwoFactorCodeDialog,
  ZTwoFactorCodeFieldSchema,
} from "./2fa/two-factor-code-dialog";

import classes from "../ui/form.module.css";

const ZPasswordFormSchema = ZTwoFactorCodeFieldSchema.extend({
  currentPassword: ZCurrentPasswordSchema,
  password: ZPasswordSchema,
  repeatedPassword: ZPasswordSchema,
}).refine((data) => data.password === data.repeatedPassword, {
  message: "Passwords do not match",
  path: ["repeatedPassword"],
});

export type TPasswordFormSchema = z.infer<typeof ZPasswordFormSchema>;

export type PasswordFormProps = {
  className?: string;
  user: SessionState["user"];
};

export const PasswordForm = ({ className, user }: PasswordFormProps) => {
  const saved = useFlash();

  const [isTwoFactorDialogOpen, setIsTwoFactorDialogOpen] = useState(false);

  const form = useForm<TPasswordFormSchema>({
    values: {
      currentPassword: "",
      password: "",
      repeatedPassword: "",
      totpCode: "",
      backupCode: "",
    },
    resolver: zodResolver(ZPasswordFormSchema),
  });

  const isSubmitting = form.formState.isSubmitting;

  const onFormSubmit = async (values: TPasswordFormSchema) => {
    const { currentPassword, password, totpCode, backupCode } = values;

    // Collect the 2FA code in a dialog once the password fields are valid.
    if (user.twoFactorEnabled && !hasTwoFactorCode(values)) {
      if (isTwoFactorDialogOpen) {
        const message = "A code is required";

        form.setError("totpCode", { message });
        form.setError("backupCode", { message });
      }

      setIsTwoFactorDialogOpen(true);
      return;
    }

    const { error } = await authClient.changePassword({
      currentPassword,
      newPassword: password,
      revokeOtherSessions: true,
      fetchOptions: {
        body: {
          totpCode: totpCode || undefined,
          backupCode: backupCode || undefined,
        },
      },
    });

    if (error) {
      const errorMessage = getPasswordChangeErrorMessage(error.code);

      if (isTwoFactorError(error.code)) {
        form.setError("totpCode", { message: errorMessage });
        form.setError("backupCode", { message: errorMessage });

        return;
      }

      // The note sits beside the form's own button, which the code dialog would cover.
      setIsTwoFactorDialogOpen(false);
      form.setError("root", { message: errorMessage });

      return;
    }

    form.reset();
    setIsTwoFactorDialogOpen(false);
    saved.flash();
  };

  // method="post" so a pre-hydration native submit can't leak passwords into the URL.
  return (
    <>
      <form
        method="post"
        className={clsx(classes.form, className)}
        onSubmit={form.handleSubmit(onFormSubmit)}
      >
        <Fieldset variant="unstyled" className={classes.stack} disabled={isSubmitting}>
          <Controller
            control={form.control}
            name="currentPassword"
            render={({ field, fieldState }) => (
              <PasswordInput
                label="Current Password"
                error={fieldState.error?.message}
                autoComplete="current-password"
                {...field}
              />
            )}
          />

          <Controller
            control={form.control}
            name="password"
            render={({ field, fieldState }) => (
              <PasswordInput
                label="New Password"
                error={fieldState.error?.message}
                autoComplete="new-password"
                {...field}
              />
            )}
          />

          <Controller
            control={form.control}
            name="repeatedPassword"
            render={({ field, fieldState }) => (
              <PasswordInput
                label="Repeat Password"
                error={fieldState.error?.message}
                autoComplete="new-password"
                {...field}
              />
            )}
          />
        </Fieldset>

        <Group justify="flex-end" gap="sm" wrap="nowrap" mt="md">
          <ControlNote>{form.formState.errors.root?.message}</ControlNote>

          <Button type="submit" loading={isSubmitting}>
            {saved.isOn && <CheckIcon size={16} className={classes.buttonIcon} />}
            {isSubmitting ? (
              <>Updating password...</>
            ) : saved.isOn ? (
              <>Password updated</>
            ) : (
              <>Update password</>
            )}
          </Button>
        </Group>
      </form>

      <TwoFactorCodeDialog
        form={form}
        open={isTwoFactorDialogOpen}
        onOpenChange={setIsTwoFactorDialogOpen}
        isSubmitting={isSubmitting}
        submitLabel="Update password"
        onSubmit={form.handleSubmit(onFormSubmit)}
      />
    </>
  );
};

const isTwoFactorError = (code: string | undefined) =>
  code === "INCORRECT_TWO_FACTOR_CODE" || code === "TWO_FACTOR_MISSING_CREDENTIALS";

const getPasswordChangeErrorMessage = (code: string | undefined) => {
  if (isTwoFactorError(code)) {
    return "The two factor code you provided is invalid. Please try again.";
  }

  if (code === "INVALID_PASSWORD") {
    return "Current password is incorrect.";
  }

  if (code === "CREDENTIAL_ACCOUNT_NOT_FOUND") {
    return "User has no password.";
  }

  return "We encountered an unknown error while attempting to update your password. Please try again later.";
};
