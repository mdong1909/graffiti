import { Badge } from "@graffiti/ui/Badge";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { Button } from "@mantine/core";
import { Link } from "@void/react";

import { useSession } from "~/client/auth/session";

import { DisableAuthenticatorAppDialog } from "../../../../src/client/account/2fa/disable-authenticator-app-dialog";
import { EnableAuthenticatorAppDialog } from "../../../../src/client/account/2fa/enable-authenticator-app-dialog";
import { ViewRecoveryCodesDialog } from "../../../../src/client/account/2fa/view-recovery-codes-dialog";
import { PasswordForm } from "../../../../src/client/account/password";
import { PasswordSetupRequestButton } from "../../../../src/client/account/password-setup-request-button";
import { SettingsHeader } from "../../../../src/client/settings/settings-header";
import type { Props } from "./index.server";

export default function SettingsSecurity({ hasEmailPasswordAccount }: Props) {
  const { user } = useSession();

  return (
    <div>
      <SettingsHeader
        title="Security"
        subtitle="Here you can manage your password and security settings."
      />

      <Sections>
        {hasEmailPasswordAccount ? (
          <Section title="Password">
            <PasswordForm user={user} />
          </Section>
        ) : (
          <Section title="Password" card>
            <SettingsRow
              label="Set a password"
              description="Your account has no password. Add one to sign in with your email and to sign documents that require it. We'll email you a link."
              actions={<PasswordSetupRequestButton />}
            />
          </Section>
        )}

        <Section title="Verification" card>
          <SettingsRow
            label="Two factor authentication"
            badges={user.twoFactorEnabled && <Badge tone="positive">Enabled</Badge>}
            description={
              hasEmailPasswordAccount
                ? "Add an authenticator to serve as a secondary authentication method when signing in, or when signing documents."
                : "Add an authenticator to serve as a secondary authentication method for signing documents."
            }
            actions={
              user.twoFactorEnabled ? (
                <DisableAuthenticatorAppDialog />
              ) : (
                <EnableAuthenticatorAppDialog />
              )
            }
          />

          {user.twoFactorEnabled && (
            <SettingsRow
              label="Recovery codes"
              description="Two factor authentication recovery codes are used to access your account in the event that you lose access to your authenticator app."
              actions={<ViewRecoveryCodesDialog />}
            />
          )}

          <SettingsRow
            label="Passkeys"
            description="Allows authenticating using biometrics, password managers, hardware keys, etc."
            actions={
              <Button
                component={Link}
                href="/settings/security/passkeys"
                variant="default"
                size="xs"
              >
                Manage passkeys
              </Button>
            }
          />
        </Section>

        <Section title="Access" card>
          <SettingsRow
            label="Recent activity"
            description="View all recent security activity related to your account."
            actions={
              <Button
                component={Link}
                href="/settings/security/activity"
                variant="default"
                size="xs"
              >
                View activity
              </Button>
            }
          />

          <SettingsRow
            label="Active sessions"
            description="View and manage all active sessions for your account."
            actions={
              <Button
                component={Link}
                href="/settings/security/sessions"
                variant="default"
                size="xs"
              >
                Manage sessions
              </Button>
            }
          />

          <SettingsRow
            label="Linked accounts"
            description="View and manage all login methods linked to your account."
            actions={
              <Button
                component={Link}
                href="/settings/security/linked-accounts"
                variant="default"
                size="xs"
              >
                Manage linked accounts
              </Button>
            }
          />
        </Section>
      </Sections>
    </div>
  );
}
