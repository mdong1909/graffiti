import { downloadFile } from '@graffiti/lib/client-only/download-file';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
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
import { zodResolver } from '@hookform/resolvers/zod';
import { Fieldset } from '@mantine/core';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { authClient } from '../../../client/auth-client';
import { RecoveryCodeList } from './recovery-code-list';
import formClasses from '../form.module.css';

const ZViewRecoveryCodesForm = z.object({
  password: z.string().min(1, { message: 'Password is required' }),
});

export type TViewRecoveryCodesForm = z.infer<typeof ZViewRecoveryCodesForm>;

export const ViewRecoveryCodesDialog = () => {
  const [isOpen, setIsOpen] = useState(false);

  const [recoveryCodes, setRecoveryCodes] = useState<Array<string> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<TViewRecoveryCodesForm>({
    defaultValues: {
      password: '',
    },
    resolver: zodResolver(ZViewRecoveryCodesForm),
  });

  const onFormSubmit = async ({ password }: TViewRecoveryCodesForm) => {
    setError(null);

    const { data, error: generateError } = await authClient.twoFactor.generateBackupCodes({ password });

    if (generateError || !data) {
      setError(generateError?.code ?? 'UNKNOWN');

      return;
    }

    setRecoveryCodes(data.backupCodes);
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

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button className={formClasses.noShrink}>Generate Codes</Button>
      </DialogTrigger>

      <DialogContent className={formClasses.wideDialog}>
        {recoveryCodes ? (
          <div>
            <DialogHeader className={formClasses.spaceBelow}>
              <DialogTitle>Recovery Codes</DialogTitle>

              <DialogDescription>
                Your new recovery codes are listed below. Please store them in a safe place.
              </DialogDescription>
            </DialogHeader>

            <RecoveryCodeList recoveryCodes={recoveryCodes} />

            <DialogFooter className={formClasses.spaceAbove}>
              <DialogClose asChild>
                <Button variant="secondary">Close</Button>
              </DialogClose>

              <Button onClick={downloadRecoveryCodes}>Download</Button>
            </DialogFooter>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onFormSubmit)}>
              <DialogHeader className={formClasses.spaceBelow}>
                <DialogTitle>View Recovery Codes</DialogTitle>

                <DialogDescription>
                  Enter your password to generate a new set of recovery codes. Any codes you have now will stop working.
                </DialogDescription>
              </DialogHeader>

              <Fieldset variant="unstyled" className={formClasses.stack} disabled={form.formState.isSubmitting}>
                <FormField
                  name="password"
                  control={form.control}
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

                {error && (
                  <Alert variant="destructive">
                    <AlertDescription>
                      {error === 'INVALID_PASSWORD' ? (
                        <>Password is incorrect. Please try again.</>
                      ) : (
                        <>Something went wrong. Please try again or contact support.</>
                      )}
                    </AlertDescription>
                  </Alert>
                )}

                <DialogFooter>
                  <DialogClose asChild>
                    <Button type="button" variant="secondary">
                      Cancel
                    </Button>
                  </DialogClose>

                  <Button type="submit" loading={form.formState.isSubmitting}>
                    Generate
                  </Button>
                </DialogFooter>
              </Fieldset>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
};
