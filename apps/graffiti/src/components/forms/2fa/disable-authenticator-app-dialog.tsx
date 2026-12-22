import { useSession } from '@graffiti/lib/client-only/providers/session';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { PasswordInput } from '@graffiti/ui/primitives/password-input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { Fieldset } from '@mantine/core';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { authClient } from '../../../client/auth-client';
import formClasses from '../form.module.css';

const ZDisable2FAForm = z.object({
  password: z.string().min(1, { message: 'Password is required' }),
});

export type TDisable2FAForm = z.infer<typeof ZDisable2FAForm>;

export const DisableAuthenticatorAppDialog = () => {
  const { toast } = useToast();
  const { refreshSession } = useSession();

  const [isOpen, setIsOpen] = useState(false);

  const disable2FAForm = useForm<TDisable2FAForm>({
    defaultValues: {
      password: '',
    },
    resolver: zodResolver(ZDisable2FAForm),
  });

  const onCloseTwoFactorDisableDialog = () => {
    disable2FAForm.reset();

    setIsOpen(!isOpen);
  };

  const { isSubmitting: isDisable2FASubmitting } = disable2FAForm.formState;

  const onDisable2FAFormSubmit = async ({ password }: TDisable2FAForm) => {
    const { error } = await authClient.twoFactor.disable({ password });

    if (error) {
      disable2FAForm.setError('password', {
        message: error.code === 'INVALID_PASSWORD' ? 'Password is incorrect.' : 'Unable to disable 2FA.',
      });

      toast({
        title: 'Unable to disable two-factor authentication',
        description:
          'We were unable to disable two-factor authentication for your account. Please ensure that you have entered your password correctly and try again.',
        variant: 'destructive',
      });

      return;
    }

    toast({
      title: 'Two-factor authentication disabled',
      description:
        'Two-factor authentication has been disabled for your account. You will no longer be required to enter a code from your authenticator app when signing in.',
    });

    flushSync(() => {
      onCloseTwoFactorDisableDialog();
    });

    await refreshSession();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onCloseTwoFactorDisableDialog}>
      <DialogTrigger asChild={true}>
        <Button className={formClasses.noShrink} variant="destructive">
          Disable 2FA
        </Button>
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Disable 2FA</DialogTitle>

          <DialogDescription>Please enter your password to disable two-factor authentication.</DialogDescription>
        </DialogHeader>

        <Form {...disable2FAForm}>
          <form onSubmit={disable2FAForm.handleSubmit(onDisable2FAFormSubmit)}>
            <Fieldset variant="unstyled" className={formClasses.stack} disabled={isDisable2FASubmitting}>
              <FormField
                name="password"
                control={disable2FAForm.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <PasswordInput autoComplete="current-password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="secondary" onClick={onCloseTwoFactorDisableDialog}>
                  Cancel
                </Button>

                <Button type="submit" variant="destructive" loading={isDisable2FASubmitting}>
                  Disable 2FA
                </Button>
              </DialogFooter>
            </Fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
