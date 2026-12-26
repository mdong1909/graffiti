import { ZPasswordSchema } from "@graffiti/shared/types/auth/password.ts";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, PasswordInput } from "@mantine/core";
import { useRouter } from "@void/react";
import { clsx } from "clsx";
import { Controller, useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { z } from "zod";

import { authClient } from "./auth-client";
import { AuthErrorCode, getAuthErrorCode } from "./auth-errors";
import { PASSWORD_UPDATED_PARAM } from "./signin";

import classes from "../ui/form.module.css";

const ZResetPasswordFormSchema = z
  .object({
    password: ZPasswordSchema,
    repeatedPassword: ZPasswordSchema,
  })
  .refine((data) => data.password === data.repeatedPassword, {
    path: ["repeatedPassword"],
    message: "Passwords don't match",
  });

export type TResetPasswordFormSchema = z.infer<typeof ZResetPasswordFormSchema>;

export type ResetPasswordFormProps = {
  className?: string;
  token: string;
};

export const ResetPasswordForm = ({ className, token }: ResetPasswordFormProps) => {
  const router = useRouter();

  const form = useForm<TResetPasswordFormSchema>({
    values: {
      password: "",
      repeatedPassword: "",
    },
    resolver: zodResolver(ZResetPasswordFormSchema),
  });

  const isSubmitting = form.formState.isSubmitting;

  const onFormSubmit = async ({ password }: Omit<TResetPasswordFormSchema, "repeatedPassword">) => {
    const { error } = await authClient.resetPassword({
      newPassword: password,
      token,
    });

    if (error) {
      const errorMessage = match(getAuthErrorCode(error))
        .with(
          AuthErrorCode.InvalidToken,
          () => "Invalid or expired token. Please request a new reset link.",
        )
        .with(
          "PASSWORD_TOO_SHORT",
          "PASSWORD_TOO_LONG",
          () => "Please choose a different password.",
        )
        .otherwise(
          () =>
            "We encountered an unknown error while attempting to reset your password. Please try again later.",
        );

      form.setError("root", {
        message: errorMessage,
      });

      return;
    }

    await router.visit(`/signin?${PASSWORD_UPDATED_PARAM}=1`);

    form.reset();
  };

  return (
    <form className={clsx(classes.form, className)} onSubmit={form.handleSubmit(onFormSubmit)}>
      <Fieldset variant="unstyled" className={classes.stack} disabled={isSubmitting}>
        {form.formState.errors.root && (
          <Notice tone="danger" title="An error occurred">
            {form.formState.errors.root.message}
          </Notice>
        )}

        <Controller
          control={form.control}
          name="password"
          render={({ field, fieldState }) => (
            <PasswordInput label="Password" error={fieldState.error?.message} {...field} />
          )}
        />

        <Controller
          control={form.control}
          name="repeatedPassword"
          render={({ field, fieldState }) => (
            <PasswordInput label="Repeat Password" error={fieldState.error?.message} {...field} />
          )}
        />
      </Fieldset>

      <LoadingButton type="submit" size="md" loading={isSubmitting} loadingLabel="Resetting…">
        Reset Password
      </LoadingButton>
    </form>
  );
};
