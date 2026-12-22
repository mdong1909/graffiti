import { ZPasswordSchema } from '@graffiti/lib/types/auth/password';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { PasswordInput } from '@graffiti/ui/primitives/password-input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { Fieldset } from '@mantine/core';
import { useRouter } from '@void/react';
import { useForm } from 'react-hook-form';
import { match } from 'ts-pattern';
import { z } from 'zod';

import classes from './form.module.css';

import { authClient } from '../../client/auth-client';
import { AuthErrorCode, getAuthErrorCode } from '../../client/auth-errors';

const ZResetPasswordFormSchema = z
  .object({
    password: ZPasswordSchema,
    repeatedPassword: ZPasswordSchema,
  })
  .refine((data) => data.password === data.repeatedPassword, {
    path: ['repeatedPassword'],
    message: "Passwords don't match",
  });

export type TResetPasswordFormSchema = z.infer<typeof ZResetPasswordFormSchema>;

export type ResetPasswordFormProps = {
  className?: string;
  token: string;
};

export const ResetPasswordForm = ({ className, token }: ResetPasswordFormProps) => {
  const router = useRouter();

  const { toast } = useToast();

  const form = useForm<TResetPasswordFormSchema>({
    values: {
      password: '',
      repeatedPassword: '',
    },
    resolver: zodResolver(ZResetPasswordFormSchema),
  });

  const isSubmitting = form.formState.isSubmitting;

  const onFormSubmit = async ({ password }: Omit<TResetPasswordFormSchema, 'repeatedPassword'>) => {
    const { error } = await authClient.resetPassword({
      newPassword: password,
      token,
    });

    if (error) {
      const errorMessage = match(getAuthErrorCode(error))
        .with(AuthErrorCode.InvalidToken, () => 'Invalid or expired token. Please request a new reset link.')
        .with('PASSWORD_TOO_SHORT', 'PASSWORD_TOO_LONG', () => 'Please choose a different password.')
        .otherwise(
          () => 'We encountered an unknown error while attempting to reset your password. Please try again later.',
        );

      toast({
        title: 'An error occurred',
        description: errorMessage,
        variant: 'destructive',
      });

      return;
    }

    await router.visit('/signin');

    form.reset();

    toast({
      title: 'Password updated',
      description: 'Your password has been updated successfully.',
      duration: 5000,
    });
  };

  return (
    <Form {...form}>
      <form className={cn(classes.form, className)} onSubmit={form.handleSubmit(onFormSubmit)}>
        <Fieldset variant="unstyled" className={classes.stack} disabled={isSubmitting}>
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <PasswordInput {...field} />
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
                  <PasswordInput {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </Fieldset>

        <Button type="submit" size="lg" loading={isSubmitting}>
          {isSubmitting ? <>Resetting Password...</> : <>Reset Password</>}
        </Button>
      </form>
    </Form>
  );
};
