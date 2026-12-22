import { getConfig } from "@graffiti/shared/utils/config.ts";
import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { Notice } from "@graffiti/ui/primitives/notice";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, Stack, TextInput } from "@mantine/core";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { Turnstile } from "@marsidev/react-turnstile";
import { useRouter } from "@void/react";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { authClient } from "../../client/auth-client";

const ZForgotPasswordFormSchema = z.object({
  email: zEmail().min(1),
});

export type TForgotPasswordFormSchema = z.infer<typeof ZForgotPasswordFormSchema>;

export const ForgotPasswordForm = () => {
  const router = useRouter();

  const turnstileSiteKey = getConfig().VITE_TURNSTILE_SITE_KEY;
  const turnstileRef = useRef<TurnstileInstance>(null);

  const form = useForm<TForgotPasswordFormSchema>({
    values: {
      email: "",
    },
    resolver: zodResolver(ZForgotPasswordFormSchema),
  });

  const isSubmitting = form.formState.isSubmitting;

  const onFormSubmit = async ({ email }: TForgotPasswordFormSchema) => {
    let token: string | undefined;

    if (turnstileSiteKey) {
      token = await turnstileRef.current
        ?.getResponsePromise(3000)
        .catch((error: unknown) => undefined);

      if (!token) {
        form.setError("root", {
          message: "Please complete the CAPTCHA challenge before requesting a reset email.",
        });

        return;
      }
    }

    // The result is ignored on purpose: the page says the same thing whether or not the email has an account.
    await authClient.requestPasswordReset({
      email,
      redirectTo: "/reset-password",
      fetchOptions: token
        ? {
            headers: {
              "x-captcha-response": token,
            },
          }
        : undefined,
    });

    await router.visit("/check-email");

    form.reset();
  };

  return (
    <Stack
      component="form"
      gap="md"
      onSubmit={(event) => {
        void form.handleSubmit(onFormSubmit)(event);
      }}
    >
      {form.formState.errors.root && (
        <Notice tone="danger" title="Human verification required">
          {form.formState.errors.root.message}
        </Notice>
      )}

      <Fieldset variant="unstyled" disabled={isSubmitting}>
        <TextInput
          type="email"
          label="Email"
          error={form.formState.errors.email?.message}
          {...form.register("email")}
        />
      </Fieldset>

      {turnstileSiteKey && (
        <Turnstile
          ref={turnstileRef}
          siteKey={turnstileSiteKey}
          options={{
            size: "flexible",
            appearance: "always",
          }}
        />
      )}

      <Button size="lg" loading={isSubmitting}>
        {isSubmitting ? <>Sending Reset Email...</> : <>Reset Password</>}
      </Button>
    </Stack>
  );
};
