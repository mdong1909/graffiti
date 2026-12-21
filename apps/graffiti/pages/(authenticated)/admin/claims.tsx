import { Input } from '@graffiti/ui/primitives/input';

import { AppFatePage } from '~/client/fate/app-fate-page';
import { urlInteger, urlString, useUrlFilters } from '~/client/use-url-filters';
import { ClaimCreateDialog } from '~/components/dialogs/claim-create-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminClaimsTable } from '~/components/tables/admin-claims-table';

import type { Props } from './claims.server';

export default function Claims(page: Props) {
  const [{ query: searchQuery }, setFilters] = useUrlFilters({
    query: urlString,
    page: urlInteger,
  });

  return (
    <div>
      <SettingsHeader hideDivider title="Subscription Claims" subtitle="Manage all subscription claims">
        <ClaimCreateDialog />
      </SettingsHeader>

      <div className="mt-4">
        <Input
          value={searchQuery}
          onChange={(e) => setFilters({ query: e.target.value, page: null }, { history: 'replace', debounceMs: 500 })}
          placeholder="Search by claim ID or name"
          className="mb-4"
        />

        <AppFatePage {...page} record="admin-claims">
          {() => <AdminClaimsTable />}
        </AppFatePage>
      </div>
    </div>
  );
}
