import { IS_DOCUMENSO_CLOUD } from '@documenso/lib/constants/app';

import { SettingsHeader } from '~/components/general/settings-header';
import { AdminTagsTable } from '~/components/tables/admin-tags-table';
import { appMetaTags } from '~/utils/meta';

export function meta() {
  return appMetaTags('Tags');
}

export default function AdminTagsPage() {
  if (!IS_DOCUMENSO_CLOUD()) {
    return null;
  }

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Tags"
        subtitle="Every tag on a user or organisation, added by an admin or a rule."
      />

      <AdminTagsTable />
    </div>
  );
}
