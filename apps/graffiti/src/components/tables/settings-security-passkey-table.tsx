import { EmptyNote } from "@graffiti/ui/primitives/empty-note";
import { Mark } from "@graffiti/ui/primitives/mark";
import { Notice } from "@graffiti/ui/primitives/notice";
import { ListRow, PlaceholderRows, RowList } from "@graffiti/ui/primitives/row-list";
import { SkeletonLine } from "@graffiti/ui/primitives/skeletons";
import { KeyIcon } from "@phosphor-icons/react";
import { DateTime } from "luxon";
import { authClient } from "../../client/auth-client";

import { SettingsSecurityPasskeyTableActions } from "./settings-security-passkey-table-actions";

export type SettingsSecurityPasskeyTableProps = {
  passkeys: Array<UserPasskey> | undefined;
  isLoading: boolean;
  isLoadingError: boolean;
  onChange: () => Promise<void>;
};

export const SettingsSecurityPasskeyTable = ({
  passkeys,
  isLoading,
  isLoadingError,
  onChange,
}: SettingsSecurityPasskeyTableProps) => {
  const results = passkeys ?? [];

  if (results.length === 0 && isLoadingError) {
    return <Notice tone="danger">Something went wrong.</Notice>;
  }

  if (results.length === 0 && isLoading) {
    return (
      <RowList bordered>
        <PlaceholderRows rows={3} end={<SkeletonLine width={120} height={30} />} />
      </RowList>
    );
  }

  if (results.length === 0) {
    return (
      <EmptyNote icon={KeyIcon} bordered>
        You have no passkeys yet.
      </EmptyNote>
    );
  }

  return (
    <RowList bordered data-testid="passkeys-list">
      {results.map((passkey) => (
        <ListRow
          key={passkey.id}
          mark={<Mark color="gray" icon={KeyIcon} />}
          title={passkey.name ?? "Unnamed passkey"}
          summary={
            passkey.createdAt
              ? `Created ${DateTime.fromJSDate(new Date(passkey.createdAt)).toRelative()}`
              : "Created at an unknown time"
          }
          end={
            <SettingsSecurityPasskeyTableActions
              passkeyId={passkey.id}
              passkeyName={passkey.name ?? "Unnamed passkey"}
              onChange={onChange}
            />
          }
        />
      ))}
    </RowList>
  );
};

/**
 * One of the viewer's passkeys, as Better Auth lists them.
 */
type UserPasskey = NonNullable<Awaited<ReturnType<typeof listPasskeys>>>[number];

/**
 * The viewer's passkeys, for `useAuthClientData`.
 */
export const listPasskeys = async () => {
  const { data: passkeys, error } = await authClient.passkey.listUserPasskeys();

  if (error) {
    throw new Error(error.message);
  }

  return passkeys;
};
