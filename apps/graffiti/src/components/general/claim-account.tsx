import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { ZPasswordSchema } from '@graffiti/lib/types/auth/password';
import { ZNameSchema } from '@graffiti/lib/types/name';
import { getConfig } from '@graffiti/lib/utils/config';
import { zEmail } from '@graffiti/lib/utils/zod';
import { Button } from '@graffiti/ui/primitives/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { PasswordInput } from '@graffiti/ui/primitives/password-input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import type { TurnstileInstance } from '@marsidev/react-turnstile';
import { Turnstile } from '@marsidev/react-turnstile';
import { useRouter } from '@void/react';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';
import { auth } from 'void/client';
import { z } from 'zod';

import classes from './claim-account.module.css';

const SIGNUP_ERROR_MESSAGES: Record<string, string> = {
  SIGNUP_DISABLED: 'Signup is currently disabled or not available for your email domain.',
  SIGNUP_DISPOSABLE_EMAIL: 'Disposable email addresses are not allowed. Please sign up with a permanent email address.',
  [AppErrorCode.ALREADY_EXISTS]:
    'We were unable to create your account. If you already have an account, try signing in instead.',
  [AppErrorCode.INVALID_REQUEST]:
    'We were unable to create your account. Please review the information you provided and try again.',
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
      return !password.includes(name) && !password.includes(email.split('@')[0]);
    },
    {
      message: 'Password should not be common or based on personal information',
      path: ['password'],
    },
  );

export type TClaimAccountFormSchema = z.infer<typeof ZClaimAccountFormSchema>;

export const ClaimAccount = ({ defaultName, defaultEmail }: ClaimAccountProps) => {
  const { toast } = useToast();

  const router = useRouter();

  const turnstileSiteKey = getConfig().VITE_TURNSTILE_SITE_KEY;
  const turnstileRef = useRef<TurnstileInstance>(null);

  const form = useForm<TClaimAccountFormSchema>({
    values: {
      name: defaultName ?? '',
      email: defaultEmail,
      password: '',
    },
    resolver: zodResolver(ZClaimAccountFormSchema),
  });

  const onFormSubmit = async ({ name, email, password }: TClaimAccountFormSchema) => {
    try {
      let token: string | undefined;

      if (turnstileSiteKey) {
        token = await turnstileRef.current?.getResponsePromise(3000).catch((error: unknown) => undefined);

        if (!token) {
          toast({
            title: 'Human verification required',
            description: 'Please complete the CAPTCHA challenge before signing in.',
            variant: 'destructive',
          });

          return;
        }
      }

      const { error: signUpError } = await auth.signUp.email({
        name,
        email,
        password,
        fetchOptions: {
          headers: token ? { 'x-captcha-response': token } : undefined,
        },
      });

      if (signUpError) {
        throw new AppError(signUpError.code ?? AppErrorCode.INVALID_REQUEST, {
          message: signUpError.message,
        });
      }

      await router.visit(`/unverified-account`);

      toast({
        title: 'Registration Successful',
        description:
          'You have successfully registered. Please verify your account by clicking on the link you received in the email.',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = SIGNUP_ERROR_MESSAGES[error.code] ?? SIGNUP_ERROR_MESSAGES.INVALID_REQUEST;

      toast({
        title: 'An error occurred',
        description: errorMessage,
        variant: 'destructive',
      });

      turnstileRef.current?.reset();
    }
  };

  return (
    <div className={classes.root}>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onFormSubmit)}>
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
                    size: 'flexible',
                    appearance: 'always',
                  }}
                />
              </div>
            )}

            <Button type="submit" className={classes.submit} loading={form.formState.isSubmitting}>
              Claim account
            </Button>
          </fieldset>
        </form>
      </Form>
    </div>
  );
};
