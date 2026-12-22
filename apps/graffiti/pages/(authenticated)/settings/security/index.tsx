import { useSession } from '@graffiti/lib/client-only/providers/session';
import { isSigninEnabledForProvider } from '@graffiti/lib/constants/auth';
import { Button } from '@graffiti/ui/primitives/button';
import { Stack } from '@mantine/core';
import { Link } from '@void/react';

import { DisableAuthenticatorAppDialog } from '../../../../src/components/forms/2fa/disable-authenticator-app-dialog';
import { EnableAuthenticatorAppDialog } from '../../../../src/components/forms/2fa/enable-authenticator-app-dialog';
import { ViewRecoveryCodesDialog } from '../../../../src/components/forms/2fa/view-recovery-codes-dialog';
import { PasswordForm } from '../../../../src/components/forms/password';
import { PasswordSetupRequestButton } from '../../../../src/components/forms/password-setup-request-button';
import { SettingsHeader } from '../../../../src/components/general/settings-header';
import { SettingsActionAlert } from '../../../../src/components/pages/settings/settings-action-alert';

import type { Props } from './index.server';

export default function SettingsSecurity({ hasEmailPasswordAccount }: Props) {
  const { user } = useSession();

  const isEmailPasswordSigninEnabled = isSigninEnabledForProvider('email');

  return (
    <div>
      <SettingsHeader title="Security" subtitle="Here you can manage your password and security settings." />

      <Stack gap="lg">
        {hasEmailPasswordAccount && <PasswordForm user={user} />}

        {!hasEmailPasswordAccount && isEmailPasswordSigninEnabled && (
          <SettingsActionAlert
            title="Set a password"
            description={
              <>
                Your account has no password. Add one to sign in with your email and to sign documents that require it.
                We'll email you a link.
              </>
            }
            action={<PasswordSetupRequestButton />}
          />
        )}

        <SettingsActionAlert
          title="Two factor authentication"
          description={
            hasEmailPasswordAccount ? (
              <>
                Add an authenticator to serve as a secondary authentication method when signing in, or when signing
                documents.
              </>
            ) : (
              <>Add an authenticator to serve as a secondary authentication method for signing documents.</>
            )
          }
          action={user.twoFactorEnabled ? <DisableAuthenticatorAppDialog /> : <EnableAuthenticatorAppDialog />}
        />

        {user.twoFactorEnabled && (
          <SettingsActionAlert
            title="Recovery codes"
            description="Two factor authentication recovery codes are used to access your account in the event that you lose access to your authenticator app."
            action={<ViewRecoveryCodesDialog />}
          />
        )}

        <SettingsActionAlert
          title="Passkeys"
          description="Allows authenticating using biometrics, password managers, hardware keys, etc."
          action={
            <Button asChild variant="outline">
              <Link href="/settings/security/passkeys">Manage passkeys</Link>
            </Button>
          }
        />

        <SettingsActionAlert
          title="Recent activity"
          description="View all recent security activity related to your account."
          action={
            <Button asChild variant="outline">
              <Link href="/settings/security/activity">View activity</Link>
            </Button>
          }
        />

        <SettingsActionAlert
          title="Active sessions"
          description="View and manage all active sessions for your account."
          action={
            <Button asChild variant="outline">
              <Link href="/settings/security/sessions">Manage sessions</Link>
            </Button>
          }
        />

        <SettingsActionAlert
          title="Linked Accounts"
          description="View and manage all login methods linked to your account."
          action={
            <Button asChild variant="outline">
              <Link href="/settings/security/linked-accounts">Manage linked accounts</Link>
            </Button>
          }
        />
      </Stack>
    </div>
  );
}
