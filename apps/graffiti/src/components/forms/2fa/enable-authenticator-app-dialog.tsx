import { downloadFile } from '@graffiti/lib/client-only/download-file';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { PasswordInput } from '@graffiti/ui/primitives/password-input';
import { PinInput, PinInputGroup, PinInputSlot } from '@graffiti/ui/primitives/pin-input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Fieldset, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { renderSVG } from 'uqr';
import { z } from 'zod';

import { authClient } from '../../../client/auth-client';
import { RecoveryCodeList } from './recovery-code-list';
import formClasses from '../form.module.css';
import classes from './two-factor.module.css';

const ZEnable2FAForm = z.object({
  token: z.string(),
});

const ZEnable2FAPasswordForm = z.object({
  password: z.string().min(1, { message: 'Password is required' }),
});

type TEnable2FAPasswordForm = z.infer<typeof ZEnable2FAPasswordForm>;

export type TEnable2FAForm = z.infer<typeof ZEnable2FAForm>;

export type EnableAuthenticatorAppDialogProps = {
  onSuccess?: () => void;
};

export const EnableAuthenticatorAppDialog = ({ onSuccess }: EnableAuthenticatorAppDialogProps) => {
  const { toast } = useToast();
  const { refreshSession } = useSession();

  const [isOpen, setIsOpen] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<Array<string> | null>(null);
  const [pendingRecoveryCodes, setPendingRecoveryCodes] = useState<Array<string>>([]);
  const [setup2FAData, setSetup2FAData] = useState<{ uri: string; secret: string } | null>(null);

  const passwordForm = useForm<TEnable2FAPasswordForm>({
    defaultValues: {
      password: '',
    },
    resolver: zodResolver(ZEnable2FAPasswordForm),
  });

  const enable2FAForm = useForm<TEnable2FAForm>({
    defaultValues: {
      token: '',
    },
    resolver: zodResolver(ZEnable2FAForm),
  });

  const { isSubmitting: isEnabling2FA } = enable2FAForm.formState;
  const { isSubmitting: isSettingUp2FA } = passwordForm.formState;

  const onSetup2FAFormSubmit = async ({ password }: TEnable2FAPasswordForm) => {
    const { data, error } = await authClient.twoFactor.enable({ password });

    if (error || !data || !('totpURI' in data)) {
      passwordForm.setError('password', {
        message:
          error && 'code' in error && error.code === 'INVALID_PASSWORD'
            ? 'Password is incorrect.'
            : 'Unable to set up 2FA.',
      });

      return;
    }

    const secret = new URL(data.totpURI).searchParams.get('secret') ?? '';

    setPendingRecoveryCodes(data.backupCodes);
    setSetup2FAData({ uri: data.totpURI, secret });
  };

  const onEnable2FAFormSubmit = async ({ token }: TEnable2FAForm) => {
    const { error } = await authClient.twoFactor.verifyTotp({ code: token });

    if (error) {
      toast({
        title: 'Unable to setup two-factor authentication',
        description:
          'We were unable to setup two-factor authentication for your account. Please ensure that you have entered your code correctly and try again.',
        variant: 'destructive',
      });

      return;
    }

    await refreshSession();

    setRecoveryCodes(pendingRecoveryCodes);
    onSuccess?.();

    toast({
      title: 'Two-factor authentication enabled',
      description: 'You will now be required to enter a code from your authenticator app when signing in.',
    });
  };

  const downloadRecoveryCodes = () => {
    if (recoveryCodes) {
      const blob = new Blob([recoveryCodes.join('\n')], {
        type: 'text/plain',
      });

      downloadFile({
        filename: 'graffiti-2FA-recovery-codes.txt',
        data: blob,
      });
    }
  };

  useEffect(() => {
    enable2FAForm.reset();
    passwordForm.reset();

    if (!isOpen) {
      setRecoveryCodes(null);
      setPendingRecoveryCodes([]);
      setSetup2FAData(null);
    }
  }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild={true}>
        <Button className={formClasses.noShrink}>Enable 2FA</Button>
      </DialogTrigger>

      <DialogContent position="center">
        {!setup2FAData && (
          <Form {...passwordForm}>
            <form onSubmit={passwordForm.handleSubmit(onSetup2FAFormSubmit)}>
              <DialogHeader>
                <DialogTitle>Enable Authenticator App</DialogTitle>
                <DialogDescription>
                  Please enter your password to start setting up two-factor authentication.
                </DialogDescription>
              </DialogHeader>

              <Fieldset
                variant="unstyled"
                disabled={isSettingUp2FA}
                className={cn(formClasses.stack, formClasses.spaceAbove)}
              >
                <FormField
                  name="password"
                  control={passwordForm.control}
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
                  <DialogClose asChild>
                    <Button type="button" variant="secondary">
                      Cancel
                    </Button>
                  </DialogClose>

                  <Button type="submit" loading={isSettingUp2FA}>
                    Continue
                  </Button>
                </DialogFooter>
              </Fieldset>
            </form>
          </Form>
        )}

        {setup2FAData &&
          (recoveryCodes ? (
            <div>
              <DialogHeader>
                <DialogTitle>Backup codes</DialogTitle>
                <DialogDescription>
                  Your recovery codes are listed below. Please store them in a safe place.
                </DialogDescription>
              </DialogHeader>

              <Box mt="md">
                <RecoveryCodeList recoveryCodes={recoveryCodes} />
              </Box>

              <DialogFooter className={formClasses.spaceAbove}>
                <DialogClose asChild>
                  <Button variant="secondary">Close</Button>
                </DialogClose>

                <Button onClick={downloadRecoveryCodes}>Download</Button>
              </DialogFooter>
            </div>
          ) : (
            <Form {...enable2FAForm}>
              <form onSubmit={enable2FAForm.handleSubmit(onEnable2FAFormSubmit)}>
                <DialogHeader>
                  <DialogTitle>Enable Authenticator App</DialogTitle>
                  <DialogDescription>
                    To enable two-factor authentication, scan the following QR code using your authenticator app.
                  </DialogDescription>
                </DialogHeader>

                <Fieldset
                  variant="unstyled"
                  disabled={isEnabling2FA}
                  className={cn(formClasses.stack, formClasses.spaceAbove)}
                >
                  <div
                    className={classes.qrCode}
                    dangerouslySetInnerHTML={{
                      __html: renderSVG(setup2FAData?.uri ?? ''),
                    }}
                  />

                  <Text size="sm" c="dimmed">
                    If your authenticator app does not support QR codes, you can use the following code instead:
                  </Text>

                  <p className={classes.secret}>{setup2FAData?.secret}</p>

                  <Text size="sm" c="dimmed">
                    Once you have scanned the QR code or entered the code manually, enter the code provided by your
                    authenticator app below.
                  </Text>

                  <FormField
                    name="token"
                    control={enable2FAForm.control}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className={classes.dimmedLabel}>Token</FormLabel>
                        <FormControl>
                          <PinInput {...field} value={field.value ?? ''} maxLength={6}>
                            {Array(6)
                              .fill(null)
                              .map((_, i) => (
                                <PinInputGroup key={i}>
                                  <PinInputSlot index={i} />
                                </PinInputGroup>
                              ))}
                          </PinInput>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="secondary">Cancel</Button>
                    </DialogClose>

                    <Button type="submit" loading={isEnabling2FA}>
                      Enable 2FA
                    </Button>
                  </DialogFooter>
                </Fieldset>
              </form>
            </Form>
          ))}
      </DialogContent>
    </Dialog>
  );
};
