import { SettingsHeader } from '../../../../../src/components/general/settings-header';
import { SettingsSecurityActivityTable } from '../../../../../src/components/tables/settings-security-activity-table';

export default function SettingsSecurityActivity() {
  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Security activity"
        subtitle="View all security activity related to your account."
      />

      <div className="mt-4">
        <SettingsSecurityActivityTable />
      </div>
    </div>
  );
}
