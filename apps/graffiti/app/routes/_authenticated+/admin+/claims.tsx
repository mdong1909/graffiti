import { Input } from '@graffiti/ui/primitives/input';
import { debounce, parseAsString, useQueryState } from 'nuqs';

import { ClaimCreateDialog } from '~/components/dialogs/claim-create-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminClaimsTable } from '~/components/tables/admin-claims-table';

export default function Claims() {
  const [searchQuery, setSearchQuery] = useQueryState(
    'query',
    parseAsString.withDefault('').withOptions({ shallow: false, limitUrlUpdates: debounce(500) }),
  );

  return (
    <div>
      <SettingsHeader hideDivider title="Subscription Claims" subtitle="Manage all subscription claims">
        <ClaimCreateDialog />
      </SettingsHeader>

      <div className="mt-4">
        <Input
          value={searchQuery}
          onChange={(e) => void setSearchQuery(e.target.value || null)}
          placeholder="Search by claim ID or name"
          className="mb-4"
        />

        <AdminClaimsTable />
      </div>
    </div>
  );
}
