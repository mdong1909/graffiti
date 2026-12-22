import { Section, Sections } from "@graffiti/ui/primitives/section";

import { useAuthClientData } from "../../../../../src/client/use-auth-client-data";
import { PasskeyCreateDialog } from "../../../../../src/components/dialogs/passkey-create-dialog";
import { SettingsHeader } from "../../../../../src/components/general/settings-header";
import {
  listPasskeys,
  SettingsSecurityPasskeyTable,
} from "../../../../../src/components/tables/settings-security-passkey-table";

export default function SettingsPasskeys() {
  const { data, isLoading, isLoadingError, refetch } = useAuthClientData(listPasskeys);

  return (
    <div>
      <SettingsHeader hideDivider title="Passkeys" subtitle="Manage your passkeys.">
        <PasskeyCreateDialog onSuccess={refetch} />
      </SettingsHeader>

      <Sections>
        <Section>
          <SettingsSecurityPasskeyTable
            passkeys={data}
            isLoading={isLoading}
            isLoadingError={isLoadingError}
            onChange={refetch}
          />
        </Section>
      </Sections>
    </div>
  );
}
