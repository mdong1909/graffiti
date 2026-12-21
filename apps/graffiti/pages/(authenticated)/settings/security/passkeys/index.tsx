import { PasskeyCreateDialog } from '../../../../../src/components/dialogs/passkey-create-dialog';
import { SettingsHeader } from '../../../../../src/components/general/settings-header';
import { SettingsSecurityPasskeyTable } from '../../../../../src/components/tables/settings-security-passkey-table';

export default function SettingsPasskeys() {
  return (
    <div>
      <SettingsHeader hideDivider title="Passkeys" subtitle="Manage your passkeys.">
        <PasskeyCreateDialog />
      </SettingsHeader>

      <div className="mt-4">
        <SettingsSecurityPasskeyTable />
      </div>
    </div>
  );
}
