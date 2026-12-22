import { ZCurrentPasswordSchema, ZPasswordSchema } from '@graffiti/lib/types/auth/password';
import type { SessionState } from '@graffiti/lib/types/session-user';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { PasswordInput } from '@graffiti/ui/primitives/password-input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { Fieldset, Group } from '@mantine/core';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import classes from './form.module.css';

import { authClient } from '../../client/auth-client';
import { hasTwoFactorCode, TwoFactorCodeDialog, ZTwoFactorCodeFieldSchema } from './2fa/two-factor-code-dialog';

const ZPasswordFormSchema = ZTwoFactorCodeFieldSchema.extend({
  currentPassword: ZCurrentPasswordSchema,
  password: ZPasswordSchema,
  repeatedPassword: ZPasswordSchema,
}).refine((data) => data.password === data.repeatedPassword, {
  message: 'Passwords do not match',
  path: ['repeatedPassword'],
});

export type TPasswordFormSchema = z.infer<typeof ZPasswordFormSchema>;

export type PasswordFormProps = {
  className?: string;
  user: SessionState['user'];
};

export const PasswordForm = ({ className, user }: PasswordFormProps) => {
  const { toast } = useToast();

  const [isTwoFactorDialogOpen, setIsTwoFactorDialogOpen] = useState(false);

  const form = useForm<TPasswordFormSchema>({
    values: {
      currentPassword: '',
      password: '',
      repeatedPassword: '',
      totpCode: '',
      backupCode: '',
    },
    resolver: zodResolver(ZPasswordFormSchema),
  });

  const isSubmitting = form.formState.isSubmitting;

  const onFormSubmit = async (values: TPasswordFormSchema) => {
    const { currentPassword, password, totpCode, backupCode } = values;

    // Collect the 2FA code in a dialog once the password fields are valid.
    if (user.twoFactorEnabled && !hasTwoFactorCode(values)) {
      if (isTwoFactorDialogOpen) {
        const message = 'A code is required';

        form.setError('totpCode', { message });
        form.setError('backupCode', { message });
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
        form.setError('totpCode', { message: errorMessage });
        form.setError('backupCode', { message: errorMessage });
      }

      toast({
        title: 'An error occurred',
        description: errorMessage,
        variant: 'destructive',
      });

      return;
    }

    form.reset();
    setIsTwoFactorDialogOpen(false);

    toast({
      title: 'Password updated',
      description: 'Your password has been updated successfully.',
      duration: 5000,
    });
  };

  return (
    <Form {...form}>
      {/* method="post" so a pre-hydration native submit can't leak passwords into the URL. */}
      <form method="post" className={cn(classes.form, className)} onSubmit={form.handleSubmit(onFormSubmit)}>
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

        <Group justify="flex-end" mt="md">
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? <>Updating password...</> : <>Update password</>}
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
  code === 'INCORRECT_TWO_FACTOR_CODE' || code === 'TWO_FACTOR_MISSING_CREDENTIALS';

const getPasswordChangeErrorMessage = (code: string | undefined) => {
  if (isTwoFactorError(code)) {
    return 'The two factor code you provided is invalid. Please try again.';
  }

  if (code === 'INVALID_PASSWORD') {
    return 'Current password is incorrect.';
  }

  if (code === 'CREDENTIAL_ACCOUNT_NOT_FOUND') {
    return 'User has no password.';
  }

  return 'We encountered an unknown error while attempting to update your password. Please try again later.';
};
