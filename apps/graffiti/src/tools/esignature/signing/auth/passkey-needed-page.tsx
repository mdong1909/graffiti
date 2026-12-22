import { Button } from "@graffiti/ui/primitives/button";
import { StatusPage } from "@graffiti/ui/primitives/centered-page";
import { Stack, Text } from "@mantine/core";
import { FingerprintIcon, KeyIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";

import { PasskeyCreateDialog } from "~/client/account/passkey-create-dialog";
import { PasswordSetupRequest } from "~/client/account/password-setup-request";

/**
 * Before a contract, for a signer with an account who has nothing to confirm with yet: they have only signed in with
 * Google or another provider.
 */
export const PasskeyNeededPage = () => {
  const router = useRouter();

  return (
    <StatusPage
      icon={FingerprintIcon}
      color="blue"
      title="Set up a passkey to sign"
      actions={
        <PasskeyCreateDialog
          trigger={
            <Button size="sm">
              <KeyIcon size={14} />
              Set up a passkey
            </Button>
          }
          onSuccess={async () => {
            await router.refresh();
          }}
        />
      }
      footer={
        <Stack gap="xs" align="center">
          <Text size="xs" c="dimmed">
            Can't use a passkey on this device? Set a password instead, and sign with that.
          </Text>

          <PasswordSetupRequest />
        </Stack>
      }
    >
      <p>
        When you sign, you confirm that it's you. A passkey does that with your fingerprint, face or
        the PIN of your device. You set it up once and then open the document.
      </p>
    </StatusPage>
  );
};
