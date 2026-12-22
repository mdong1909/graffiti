import { RecipientRole } from '@graffiti/db/enums';
import { AppError } from '@graffiti/lib/errors/app-error';
import { DocumentAuth } from '@graffiti/lib/types/document-auth';
import type { TRecipientActionAuth } from '@graffiti/lib/types/document-auth';
import { Alert, AlertDescription, AlertTitle } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import { DialogFooter } from '@graffiti/ui/primitives/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { PinInput, PinInputGroup, PinInputSlot } from '@graffiti/ui/primitives/pin-input';
import { zodResolver } from '@hookform/resolvers/zod';
import { Stack, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { match } from 'ts-pattern';
import { z } from 'zod';

import { EnableAuthenticatorAppDialog } from '~/components/forms/2fa/enable-authenticator-app-dialog';

import { useRequiredDocumentSigningAuthContext } from './document-signing-auth-provider';

export type DocumentSigningAuth2FAProps = {
  actionTarget?: 'FIELD' | 'DOCUMENT';
  open: boolean;
  onOpenChange: (value: boolean) => void;
  onReauthFormSubmit: (values?: TRecipientActionAuth) => Promise<void> | void;
};

const Z2FAAuthFormSchema = z.object({
  token: z
    .string()
    .min(4, { message: 'Token must at least 4 characters long' })
    .max(10, { message: 'Token must be at most 10 characters long' }),
});

type T2FAAuthFormSchema = z.infer<typeof Z2FAAuthFormSchema>;

export const DocumentSigningAuth2FA = ({
  actionTarget = 'FIELD',
  onReauthFormSubmit,
  open,
  onOpenChange,
}: DocumentSigningAuth2FAProps) => {
  const { recipient, user, isCurrentlyAuthenticating, setIsCurrentlyAuthenticating } =
    useRequiredDocumentSigningAuthContext();

  const form = useForm<T2FAAuthFormSchema>({
    resolver: zodResolver(Z2FAAuthFormSchema),
    defaultValues: {
      token: '',
    },
  });

  const [is2FASetupSuccessful, setIs2FASetupSuccessful] = useState(false);
  const [formErrorCode, setFormErrorCode] = useState<string | null>(null);

  const onFormSubmit = async ({ token }: T2FAAuthFormSchema) => {
    try {
      setIsCurrentlyAuthenticating(true);

      await onReauthFormSubmit({
        type: DocumentAuth.TWO_FACTOR_AUTH,
        token,
      });

      setIsCurrentlyAuthenticating(false);

      onOpenChange(false);
    } catch (error_) {
      setIsCurrentlyAuthenticating(false);

      const error = AppError.parseError(error_);
      setFormErrorCode(error.code);

      // Todo: Alert.
    }
  };

  useEffect(() => {
    form.reset({
      token: '',
    });

    setIs2FASetupSuccessful(false);
    setFormErrorCode(null);
  }, [open]);

  if (!user?.twoFactorEnabled && !is2FASetupSuccessful) {
    return (
      <Stack gap="md">
        <Alert variant="warning">
          <AlertDescription>
            <p>
              {match({ role: recipient.role, actionTarget })
                .with({ role: RecipientRole.SIGNER, actionTarget: 'FIELD' }, () => (
                  <>You need to setup 2FA to sign this field.</>
                ))
                .with({ role: RecipientRole.SIGNER, actionTarget: 'DOCUMENT' }, () => (
                  <>You need to setup 2FA to sign this document.</>
                ))
                .with({ role: RecipientRole.APPROVER, actionTarget: 'FIELD' }, () => (
                  <>You need to setup 2FA to approve this field.</>
                ))
                .with({ role: RecipientRole.APPROVER, actionTarget: 'DOCUMENT' }, () => (
                  <>You need to setup 2FA to approve this document.</>
                ))
                .with({ role: RecipientRole.VIEWER, actionTarget: 'FIELD' }, () => (
                  <>You need to setup 2FA to view this field.</>
                ))
                .with({ role: RecipientRole.VIEWER, actionTarget: 'DOCUMENT' }, () => (
                  <>You need to setup 2FA to mark this document as viewed.</>
                ))
                .with({ role: RecipientRole.CC, actionTarget: 'FIELD' }, () => (
                  <>You need to setup 2FA to view this field.</>
                ))
                .with({ role: RecipientRole.CC, actionTarget: 'DOCUMENT' }, () => (
                  <>You need to setup 2FA to view this document.</>
                ))
                .with({ role: RecipientRole.ASSISTANT, actionTarget: 'FIELD' }, () => (
                  <>You need to setup 2FA to assist with this field.</>
                ))
                .with({ role: RecipientRole.ASSISTANT, actionTarget: 'DOCUMENT' }, () => (
                  <>You need to setup 2FA to assist with this document.</>
                ))
                .exhaustive()}
            </p>
            <Text inherit mt="xs">
              By enabling 2FA, you will be required to enter a code from your authenticator app every time you sign in
              using email password.
            </Text>
          </AlertDescription>
        </Alert>
        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Close
          </Button>

          <EnableAuthenticatorAppDialog onSuccess={() => setIs2FASetupSuccessful(true)} />
        </DialogFooter>
      </Stack>
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onFormSubmit)}>
        <fieldset disabled={isCurrentlyAuthenticating}>
          <Stack gap="md">
            <FormField
              control={form.control}
              name="token"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>2FA token</FormLabel>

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

            {formErrorCode && (
              <Alert variant="destructive">
                <AlertTitle>Unauthorized</AlertTitle>
                <AlertDescription>
                  We were unable to verify your details. Please try again or contact support
                </AlertDescription>
              </Alert>
            )}

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>

              <Button type="submit" loading={isCurrentlyAuthenticating}>
                Sign
              </Button>
            </DialogFooter>
          </Stack>
        </fieldset>
      </form>
    </Form>
  );
};
