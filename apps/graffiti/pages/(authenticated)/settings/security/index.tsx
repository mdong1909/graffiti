import { useSession } from "@graffiti/lib/client-only/providers/session";
import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import { Section, Sections } from "@graffiti/ui/primitives/section";
import { SettingsRow } from "@graffiti/ui/primitives/settings-row";
import { Link } from "@void/react";

import { DisableAuthenticatorAppDialog } from "../../../../src/components/forms/2fa/disable-authenticator-app-dialog";
import { EnableAuthenticatorAppDialog } from "../../../../src/components/forms/2fa/enable-authenticator-app-dialog";
import { ViewRecoveryCodesDialog } from "../../../../src/components/forms/2fa/view-recovery-codes-dialog";
import { PasswordForm } from "../../../../src/components/forms/password";
import { PasswordSetupRequestButton } from "../../../../src/components/forms/password-setup-request-button";
import { SettingsHeader } from "../../../../src/components/general/settings-header";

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
            badge={user.twoFactorEnabled && <Badge variant="default">Enabled</Badge>}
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
              <Button asChild variant="outline" size="sm">
                <Link href="/settings/security/passkeys">Manage passkeys</Link>
              </Button>
            }
          />
        </Section>

        <Section title="Access" card>
          <SettingsRow
            label="Recent activity"
            description="View all recent security activity related to your account."
            actions={
              <Button asChild variant="outline" size="sm">
                <Link href="/settings/security/activity">View activity</Link>
              </Button>
            }
          />

          <SettingsRow
            label="Active sessions"
            description="View and manage all active sessions for your account."
            actions={
              <Button asChild variant="outline" size="sm">
                <Link href="/settings/security/sessions">Manage sessions</Link>
              </Button>
            }
          />

          <SettingsRow
            label="Linked accounts"
            description="View and manage all login methods linked to your account."
            actions={
              <Button asChild variant="outline" size="sm">
                <Link href="/settings/security/linked-accounts">Manage linked accounts</Link>
              </Button>
            }
          />
        </Section>
      </Sections>
    </div>
  );
}
