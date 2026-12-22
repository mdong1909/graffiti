import { ZCurrentPasswordSchema, ZPasswordSchema } from "@graffiti/shared/types/auth/password.ts";
import type { SessionState } from "@graffiti/shared/types/session-user.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { PasswordInput } from "@graffiti/ui/primitives/password-input";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, Group } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { authClient } from "../../client/auth-client";
import {
  hasTwoFactorCode,
  TwoFactorCodeDialog,
  ZTwoFactorCodeFieldSchema,
} from "./2fa/two-factor-code-dialog";

import classes from "./form.module.css";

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

  return (
    <Form {...form}>
      {/* method="post" so a pre-hydration native submit can't leak passwords into the URL. */}
      <form
        method="post"
        className={cn(classes.form, className)}
        onSubmit={form.handleSubmit(onFormSubmit)}
      >
        <Fieldset variant="unstyled" className={classes.stack} disabled={isSubmitting}>
          <FormField
            control={form.control}
            name="currentPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Current Password</FormLabel>
                <FormControl>
                  <PasswordInput autoComplete="current-password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New Password</FormLabel>
                <FormControl>
                  <PasswordInput autoComplete="new-password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="repeatedPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Repeat Password</FormLabel>
                <FormControl>
                  <PasswordInput autoComplete="new-password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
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

      <TwoFactorCodeDialog<TPasswordFormSchema>
        open={isTwoFactorDialogOpen}
        onOpenChange={setIsTwoFactorDialogOpen}
        isSubmitting={isSubmitting}
        submitLabel="Update password"
        onSubmit={form.handleSubmit(onFormSubmit)}
      />
    </Form>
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
