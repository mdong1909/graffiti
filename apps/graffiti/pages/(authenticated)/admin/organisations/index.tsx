import { Input } from '@graffiti/ui/primitives/input';

import { urlInteger, urlString, useUrlFilters } from '~/client/use-url-filters';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminOrganisationsTable } from '~/components/tables/admin-organisations-table';

export default function Organisations() {
  const [{ query: searchQuery }, setFilters] = useUrlFilters({
    query: urlString,
    page: urlInteger,
  });

  return (
    <div>
      <SettingsHeader hideDivider title="Manage organisations" subtitle="Search and manage all organisations" />

      <div className="mt-4">
        <Input
          value={searchQuery}
          onChange={(e) => setFilters({ query: e.target.value, page: null }, { history: 'replace', debounceMs: 500 })}
          placeholder="Search by organisation ID, name, customer ID or owner email"
          className="mb-4"
        />

        <AdminOrganisationsTable />
      </div>
    </div>
  );
}
