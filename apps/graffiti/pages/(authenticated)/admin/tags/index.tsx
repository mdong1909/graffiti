import { IS_GRAFFITI_CLOUD } from '@graffiti/lib/constants/app';

import { AppFatePage } from '~/client/fate/app-fate-page';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminTagsTable } from '~/components/tables/admin-tags-table';

import type { Props } from './index.server';

export default function AdminTagsPage(page: Props) {
  if (!IS_GRAFFITI_CLOUD()) {
    return null;
  }

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Tags"
        subtitle="Every tag on a user or organisation, added by an admin or a rule."
      />

      <AppFatePage {...page} record="admin-tags">
        {() => <AdminTagsTable />}
      </AppFatePage>
    </div>
  );
}
