import { Stack } from '@mantine/core';
import { AdminEmailBlocklistSection } from '~/components/general/admin-email-blocklist-section';
import { AdminSiteBannerSection } from '~/components/general/admin-site-banner-section';
import { SettingsHeader } from '~/components/general/settings-header';

import type { Props } from './site-settings.server';

export default function AdminSiteSettingsPage({ banner, emailBlocklist }: Props) {
  return (
    <div>
      <SettingsHeader title="Site Settings" subtitle="Manage your site settings here" />

      <Stack gap="3rem" mt="xl">
        <AdminSiteBannerSection banner={banner} />

        <AdminEmailBlocklistSection emailBlocklist={emailBlocklist} />
      </Stack>
    </div>
  );
}
