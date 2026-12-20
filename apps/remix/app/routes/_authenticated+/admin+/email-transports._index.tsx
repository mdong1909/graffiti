import { Input } from '@documenso/ui/primitives/input';
import { debounce, parseAsString, useQueryState } from 'nuqs';

import { EmailTransportCreateDialog } from '~/components/dialogs/email-transport-create-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminEmailTransportsTable } from '~/components/tables/admin-email-transports-table';

export default function AdminEmailTransportsPage() {
  const [searchQuery, setSearchQuery] = useQueryState(
    'query',
    parseAsString.withDefault('').withOptions({ shallow: false, limitUrlUpdates: debounce(500) }),
  );

  return (
    <div>
      <SettingsHeader hideDivider title="Email Transports" subtitle="Manage all email transports">
        <EmailTransportCreateDialog />
      </SettingsHeader>

      <div className="mt-4">
        <Input
          value={searchQuery}
          onChange={(e) => void setSearchQuery(e.target.value || null)}
          placeholder="Search by name or from address"
          className="mb-4"
        />

        <AdminEmailTransportsTable />
      </div>
    </div>
  );
}
