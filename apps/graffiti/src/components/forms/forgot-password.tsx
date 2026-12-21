import { getConfig } from '@graffiti/lib/utils/config';
import { zEmail } from '@graffiti/lib/utils/zod';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import type { TurnstileInstance } from '@marsidev/react-turnstile';
import { Turnstile } from '@marsidev/react-turnstile';
import { useRouter } from '@void/react';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { authClient } from '../../client/auth-client';

const ZForgotPasswordFormSchema = z.object({
  email: zEmail().min(1),
});

export type TForgotPasswordFormSchema = z.infer<typeof ZForgotPasswordFormSchema>;

export type ForgotPasswordFormProps = {
  className?: string;
};

export const ForgotPasswordForm = ({ className }: ForgotPasswordFormProps) => {
  const { toast } = useToast();

  const router = useRouter();

  const turnstileSiteKey = getConfig().VITE_TURNSTILE_SITE_KEY;
  const turnstileRef = useRef<TurnstileInstance>(null);

  const form = useForm<TForgotPasswordFormSchema>({
    values: {
      email: '',
    },
    resolver: zodResolver(ZForgotPasswordFormSchema),
  });

  const isSubmitting = form.formState.isSubmitting;

  const onFormSubmit = async ({ email }: TForgotPasswordFormSchema) => {
    let token: string | undefined;

    if (turnstileSiteKey) {
      token = await turnstileRef.current?.getResponsePromise(3000).catch((error: unknown) => undefined);

      if (!token) {
        toast({
          title: 'Human verification required',
          description: 'Please complete the CAPTCHA challenge before requesting a reset email.',
          variant: 'destructive',
        });

        return;
      }
    }

    // The result is ignored on purpose: the page says the same thing whether or not the email has an account.
    await authClient.requestPasswordReset({
      email,
      redirectTo: '/reset-password',
      fetchOptions: token
        ? {
            headers: {
              'x-captcha-response': token,
            },
          }
        : undefined,
    });

    await router.visit('/check-email');

    toast({
      title: 'Reset email sent',
      description:
        'A password reset email has been sent, if you have an account you should see it in your inbox shortly.',
      duration: 5000,
    });

    form.reset();
  };

  return (
    <Form {...form}>
      <form className={cn('flex w-full flex-col gap-y-4', className)} onSubmit={form.handleSubmit(onFormSubmit)}>
        <fieldset className="flex w-full flex-col gap-y-4" disabled={isSubmitting}>
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input type="email" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </fieldset>

        {turnstileSiteKey && (
          <Turnstile
            ref={turnstileRef}
            siteKey={turnstileSiteKey}
            options={{
              size: 'flexible',
              appearance: 'always',
            }}
          />
        )}

        <Button size="lg" loading={isSubmitting}>
          {isSubmitting ? <>Sending Reset Email...</> : <>Reset Password</>}
        </Button>
      </form>
    </Form>
  );
};
