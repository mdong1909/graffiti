import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, TextInput } from "@mantine/core";
import { clsx } from "clsx";
import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";

import { authClient } from "./auth-client";

import classes from "../ui/form.module.css";

const ZSendConfirmationEmailFormSchema = z.object({
  email: zEmail().min(1),
});

export type TSendConfirmationEmailFormSchema = z.infer<typeof ZSendConfirmationEmailFormSchema>;

export type SendConfirmationEmailFormProps = {
  className?: string;
};

export const SendConfirmationEmailForm = ({ className }: SendConfirmationEmailFormProps) => {
  const [isSent, setIsSent] = useState(false);

  const form = useForm<TSendConfirmationEmailFormSchema>({
    values: {
      email: "",
    },
    resolver: zodResolver(ZSendConfirmationEmailFormSchema),
  });

  const isSubmitting = form.formState.isSubmitting;

  const onFormSubmit = async ({ email }: TSendConfirmationEmailFormSchema) => {
    setIsSent(false);

    const { error } = await authClient.sendVerificationEmail({
      email,
      callbackURL: "/verify-email",
    });

    if (error) {
      form.setError("root", {
        message:
          "An error occurred while sending your confirmation email. Please try again and make sure you enter the correct email address.",
      });

      return;
    }

    form.reset();
    setIsSent(true);
  };

  return (
    <form
      className={clsx(classes.form, classes.spaceAboveLg, className)}
      onSubmit={form.handleSubmit(onFormSubmit)}
    >
      <Fieldset variant="unstyled" className={classes.stack} disabled={isSubmitting}>
        <Controller
          control={form.control}
          name="email"
          render={({ field }) => <TextInput label="Email address" type="email" {...field} />}
        />

        <LoadingButton
          size="md"
          type="submit"
          disabled={isSubmitting}
          loading={isSubmitting}
          loadingLabel="Sending…"
        >
          Send confirmation email
        </LoadingButton>

        <ControlNote>{form.formState.errors.root?.message}</ControlNote>

        <ControlNote tone="positive">
          {isSent &&
            "A confirmation email has been sent, and it should arrive in your inbox shortly."}
        </ControlNote>
      </Fieldset>
    </form>
  );
};
