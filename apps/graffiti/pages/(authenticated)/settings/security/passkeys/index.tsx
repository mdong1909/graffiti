import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";

import { PasskeyCreateDialog } from "../../../../../src/client/account/passkey-create-dialog";
import {
  listPasskeys,
  SettingsSecurityPasskeyTable,
} from "../../../../../src/client/account/settings-security-passkey-table";
import { useAuthClientData } from "../../../../../src/client/account/use-auth-client-data";
import { SettingsHeader } from "../../../../../src/client/settings/settings-header";
import { YourSettingsPage } from "../../../../../src/client/settings/settings-page";

export default function SettingsPasskeys() {
  const { data, isLoading, isLoadingError, refetch } = useAuthClientData(listPasskeys);

  return (
    <YourSettingsPage isSubpage>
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
    </YourSettingsPage>
  );
}
