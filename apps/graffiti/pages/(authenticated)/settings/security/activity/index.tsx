import { Box } from '@mantine/core';
import { AppFatePage } from '../../../../../src/client/fate/app-fate-page';
import { SettingsHeader } from '../../../../../src/components/general/settings-header';
import { SettingsSecurityActivityTable } from '../../../../../src/components/tables/settings-security-activity-table';

import type { Props } from './index.server';

export default function SettingsSecurityActivity({ userId, ...page }: Props) {
  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Security activity"
        subtitle="View all security activity related to your account."
      />

      <Box mt="md">
        <AppFatePage {...page} record={userId}>
          {(mode) => <SettingsSecurityActivityTable mode={mode} />}
        </AppFatePage>
      </Box>
    </div>
  );
}
