import { useFlash } from "@graffiti/client/hooks/use-flash.ts";
import { getOidcProviderLabel } from "@graffiti/shared/constants/auth.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { SkeletonLine } from "@graffiti/ui/loading/Skeletons";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Button, Text } from "@mantine/core";
import { Link } from "@void/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { authClient } from "~/client/auth/auth-client";
import { useSession } from "~/client/auth/session";
import { toHref } from "~/client/url/href";

import { DisableAuthenticatorAppDialog } from "./2fa/disable-authenticator-app-dialog";
import { EnableAuthenticatorAppDialog } from "./2fa/enable-authenticator-app-dialog";
import { ViewRecoveryCodesDialog } from "./2fa/view-recovery-codes-dialog";
import { PasswordForm } from "./password";
import { PasswordSetupRequestButton } from "./password-setup-request-button";
import { listPasskeys } from "./settings-security-passkey-table";
import { useAuthClientData } from "./use-auth-client-data";

type SecurityRowsProps = {
  hasPassword: boolean;
  passwordChangedAt: Date | null;
};

export const SecurityRows = ({ hasPassword, passwordChangedAt }: SecurityRowsProps) => {
  const { user } = useSession();
  const passkeys = useAuthClientData(listPasskeys);

  return (
    <>
      {hasPassword ? (
        <PasswordRow changedAt={passwordChangedAt} />
      ) : (
        <SettingsRow
          label="Password"
          description="Add one to sign in with your email, and to sign documents that ask for it. We’ll email you a link."
          value="Not set"
          actions={<PasswordSetupRequestButton />}
        />
      )}

      <SettingsRow
        label="Two-factor authentication"
        description={
          hasPassword
            ? "Asks for a code from your phone when you sign in or sign a document."
            : "Asks for a code from your phone when you sign a document."
        }
        value={user.twoFactorEnabled ? "On" : "Off"}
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
          description="Get you in if you lose your phone."
          actions={<ViewRecoveryCodesDialog />}
        />
      )}

      <SettingsRow
        label="Passkeys"
        description="Sign in with your fingerprint, face or a security key."
        value={
          <LoadedValue source={passkeys}>
            {(data) => data.map(({ name }) => name || "Unnamed").join(", ") || "None yet"}
          </LoadedValue>
        }
        actions={<PageButton href="/settings/security/passkeys" label="Manage passkeys" />}
      />
    </>
  );
};

export const AccessRows = () => {
  const sessions = useAuthClientData(async () => {
    const { data, error } = await authClient.listSessions();

    if (error) {
      throw new Error(error.message);
    }

    return data;
  });

  const accounts = useAuthClientData(async () => {
    const { data, error } = await authClient.listAccounts();

    if (error) {
      throw new Error(error.message);
    }

    return data;
  });

  return (
    <>
      <SettingsRow
        label="Where you’re signed in"
        value={
          <LoadedValue source={sessions}>
            {({ length }) => (length === 1 ? "1 device" : `${length} devices`)}
          </LoadedValue>
        }
        actions={
          <>
            <Button
              component={Link}
              href="/settings/security/activity"
              variant="subtle"
              color="gray"
              size="xs"
            >
              See activity
            </Button>
            <PageButton href="/settings/security/sessions" label="Manage sessions" />
          </>
        }
      />

      <SettingsRow
        label="Linked accounts"
        description="Ways you can sign in."
        value={
          <LoadedValue source={accounts}>
            {(data) =>
              data.map(({ providerId }) => getProviderName(providerId)).join(", ") || "None yet"
            }
          </LoadedValue>
        }
        actions={
          <PageButton href="/settings/security/linked-accounts" label="Manage linked accounts" />
        }
      />
    </>
  );
};

const PasswordRow = ({ changedAt }: { changedAt: Date | null }) => {
  const { user } = useSession();
  const { timeZone } = useTimeClock();
  const [isEditing, setIsEditing] = useState(false);
  const updated = useFlash(5000);

  return (
    <SettingsRow
      label="Password"
      value="Set"
      caption={
        updated.isOn ? (
          <span role="status">Password updated</span>
        ) : (
          changedAt && `Last changed on ${formatDate(changedAt, { timeZone })}`
        )
      }
      actions={
        !isEditing && (
          <Button
            variant="default"
            size="xs"
            aria-label="Change password"
            onClick={() => setIsEditing(true)}
          >
            Change
          </Button>
        )
      }
      detail={
        isEditing && (
          <PasswordForm
            user={user}
            onSaved={() => {
              setIsEditing(false);
              updated.flash();
            }}
            onCancel={() => setIsEditing(false)}
          />
        )
      }
    />
  );
};

type LoadedValueProps<T> = {
  source: { data: T | undefined; isLoadingError: boolean };
  children: (data: T) => ReactNode;
};

const LoadedValue = <T,>({ source: { data, isLoadingError }, children }: LoadedValueProps<T>) => {
  if (isLoadingError) {
    return (
      <Text size="sm" c="dimmed">
        Couldn’t be loaded
      </Text>
    );
  }

  return data === undefined ? <SkeletonLine width={96} /> : children(data);
};

const PageButton = ({ href, label }: { href: string; label: string }) => (
  <Button component={Link} href={toHref(href)} variant="default" size="xs" aria-label={label}>
    Manage
  </Button>
);

const getProviderName = (providerId: string) => {
  if (providerId === "oidc") {
    return getOidcProviderLabel() ?? "Single sign-on";
  }

  return PROVIDER_NAMES[providerId] ?? providerId;
};

const PROVIDER_NAMES: Record<string, string | undefined> = {
  credential: "Email and password",
  google: "Google",
  microsoft: "Microsoft",
};
