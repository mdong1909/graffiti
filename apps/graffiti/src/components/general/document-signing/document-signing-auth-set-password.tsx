import { Alert, AlertDescription, AlertTitle } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import { DialogFooter } from '@graffiti/ui/primitives/dialog';
import { Stack } from '@mantine/core';

import { PasswordSetupRequest } from '~/components/forms/password-setup-request';

export type DocumentSigningAuthSetPasswordProps = {
  onOpenChange: (value: boolean) => void;
};

/**
 * Shown in place of the password reauth form when the signed in user has no
 * password (e.g. they signed up via OAuth or a passkey).
 *
 * Password based action auth is meant to prove more than possession of a session,
 * so rather than letting the session set a password inline we send the user the
 * verified reset link and ask them to come back.
 */
export const DocumentSigningAuthSetPassword = ({ onOpenChange }: DocumentSigningAuthSetPasswordProps) => {
  return (
    <Stack gap="md">
      <Alert variant="neutral">
        <AlertTitle>No password set</AlertTitle>
        <AlertDescription>
          Signing this field requires a password, but your account does not have one. We can email you a link to set
          one. Once done, sign in again and return to this document to continue.
        </AlertDescription>
      </Alert>

      <PasswordSetupRequest />

      <DialogFooter>
        <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
          Close
        </Button>
      </DialogFooter>
    </Stack>
  );
};
