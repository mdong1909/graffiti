import { zEmail } from "@graffiti/shared/utils/zod.ts";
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
import { Input } from "@graffiti/ui/primitives/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset } from "@mantine/core";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { authClient } from "../../client/auth-client";

import classes from "./form.module.css";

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
    <Form {...form}>
      <form
        className={cn(classes.form, classes.spaceAboveLg, className)}
        onSubmit={form.handleSubmit(onFormSubmit)}
      >
        <Fieldset variant="unstyled" className={classes.stack} disabled={isSubmitting}>
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email address</FormLabel>
                <FormControl>
                  <Input type="email" {...field} />
                </FormControl>
              </FormItem>
            )}
          />

          <FormMessage />

          <Button size="lg" type="submit" disabled={isSubmitting} loading={isSubmitting}>
            Send confirmation email
          </Button>

          <ControlNote>{form.formState.errors.root?.message}</ControlNote>

          <ControlNote tone="positive">
            {isSent &&
              "A confirmation email has been sent, and it should arrive in your inbox shortly."}
          </ControlNote>
        </Fieldset>
      </form>
    </Form>
  );
};
