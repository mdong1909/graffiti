import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZPasswordSchema } from "@graffiti/shared/types/auth/password.ts";
import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { getConfig } from "@graffiti/shared/utils/config.ts";
import { zEmail } from "@graffiti/shared/utils/zod.ts";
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
import { PasswordInput } from "@graffiti/ui/primitives/password-input";
import { zodResolver } from "@hookform/resolvers/zod";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { Turnstile } from "@marsidev/react-turnstile";
import { useRouter } from "@void/react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { auth } from "void/client";
import { z } from "zod";

import classes from "./claim-account.module.css";

const SIGNUP_ERROR_MESSAGES: Record<string, string> = {
  SIGNUP_DISPOSABLE_EMAIL:
    "Disposable email addresses are not allowed. Please sign up with a permanent email address.",
  [AppErrorCode.ALREADY_EXISTS]:
    "We were unable to create your account. If you already have an account, try signing in instead.",
  [AppErrorCode.INVALID_REQUEST]:
    "We were unable to create your account. Please review the information you provided and try again.",
};

export type ClaimAccountProps = {
  defaultName: string;
  defaultEmail: string;
  trigger?: React.ReactNode;
};

const ZClaimAccountFormSchema = z
  .object({
    name: ZNameSchema,
    email: zEmail().min(1),
    password: ZPasswordSchema,
  })
  .refine(
    (data) => {
      const { name, email, password } = data;
      return !password.includes(name) && !password.includes(email.split("@")[0]);
    },
    {
      message: "Password should not be common or based on personal information",
      path: ["password"],
    },
  );

export type TClaimAccountFormSchema = z.infer<typeof ZClaimAccountFormSchema>;

export const ClaimAccount = ({ defaultName, defaultEmail }: ClaimAccountProps) => {
  const router = useRouter();

  const [submitError, setSubmitError] = useState<string | null>(null);

  const turnstileSiteKey = getConfig().VITE_TURNSTILE_SITE_KEY;
  const turnstileRef = useRef<TurnstileInstance>(null);

  const form = useForm<TClaimAccountFormSchema>({
    values: {
      name: defaultName ?? "",
      email: defaultEmail,
      password: "",
    },
    resolver: zodResolver(ZClaimAccountFormSchema),
  });

  const onFormSubmit = async ({ name, email, password }: TClaimAccountFormSchema) => {
    setSubmitError(null);

    try {
      let token: string | undefined;

      if (turnstileSiteKey) {
        token = await turnstileRef.current
          ?.getResponsePromise(3000)
          .catch((error: unknown) => undefined);

        if (!token) {
          setSubmitError("Please complete the CAPTCHA challenge before signing in.");

          return;
        }
      }

      const { error: signUpError } = await auth.signUp.email({
        name,
        email,
        password,
        fetchOptions: {
          headers: token ? { "x-captcha-response": token } : undefined,
        },
      });

      if (signUpError) {
        throw new AppError(signUpError.code ?? AppErrorCode.INVALID_REQUEST, {
          message: signUpError.message,
        });
      }

      await router.visit(`/unverified-account`);
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage =
        SIGNUP_ERROR_MESSAGES[error.code] ?? SIGNUP_ERROR_MESSAGES.INVALID_REQUEST;

      setSubmitError(errorMessage);

      turnstileRef.current?.reset();
    }
  };

  return (
    <div className={classes.root}>
      <Form {...form}>
        <form
          onSubmit={(event) => {
            void form.handleSubmit(onFormSubmit)(event);
          }}
        >
          <fieldset disabled={form.formState.isSubmitting} className={classes.fieldset}>
            <FormField
              name="name"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="Enter your name" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="email"
              control={form.control}
              render={({ field }) => (
                <FormItem className={classes.field}>
                  <FormLabel>Email address</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="Enter your email" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="password"
              control={form.control}
              render={({ field }) => (
                <FormItem className={classes.field}>
                  <FormLabel>Set a password</FormLabel>
                  <FormControl>
                    <PasswordInput {...field} placeholder="Pick a password" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {turnstileSiteKey && (
              <div className={classes.field}>
                <Turnstile
                  ref={turnstileRef}
                  siteKey={turnstileSiteKey}
                  options={{
                    size: "flexible",
                    appearance: "always",
                  }}
                />
              </div>
            )}

            <Button type="submit" className={classes.submit} loading={form.formState.isSubmitting}>
              Claim account
            </Button>

            {submitError && (
              <div className={classes.field}>
                <ControlNote>{submitError}</ControlNote>
              </div>
            )}
          </fieldset>
        </form>
      </Form>
    </div>
  );
};
