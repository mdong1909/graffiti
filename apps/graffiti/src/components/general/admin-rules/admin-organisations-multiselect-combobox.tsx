import { MultiSelect } from '@graffiti/ui/primitives/multiselect';
import type { Option } from '@graffiti/ui/primitives/multiselect';
import { useFateClient } from 'react-fate';

import {
  AdminOrganisationRowView,
  AdminOrganisationsPageView,
  adminOrganisationsRequest,
} from '~/client/admin/organisations-views';

export type AdminOrganisationOption = {
  id: string;
  name: string;
  url: string;
};

type AdminOrganisationsMultiSelectComboboxProps = {
  /**
   * Currently selected organisations. Must include name/url so chips render with proper labels
   * before the first search returns results.
   */
  selectedOrganisations: Array<AdminOrganisationOption>;
  onChange: (organisations: Array<AdminOrganisationOption>) => void;
  className?: string;
  dataTestId?: string;
};

const toOption = (organisation: AdminOrganisationOption): Option => ({
  value: organisation.id,
  label: `${organisation.name} (${organisation.url})`,
  // Stash these so we can reconstruct AdminOrganisationOption on change.
  name: organisation.name,
  url: organisation.url,
});

const fromOption = (option: Option): AdminOrganisationOption => ({
  id: option.value,
  name: typeof option.name === 'string' ? option.name : '',
  url: typeof option.url === 'string' ? option.url : '',
});

/**
 * Searchable multi-select for picking organisations across the platform, backed by
 * the `adminOrganisations` fate root with server-side search.
 */
export const AdminOrganisationsMultiSelectCombobox = ({
  selectedOrganisations,
  onChange,
  className,
  dataTestId,
}: AdminOrganisationsMultiSelectComboboxProps) => {
  const fate = useFateClient();

  const handleSearch = async (query: string): Promise<Array<Option>> => {
    const { adminOrganisations } = await fate.request(
      adminOrganisationsRequest({
        query,
        page: 1,
        perPage: 20,
      }),
      {
        mode: 'network-only',
      },
    );

    if (!adminOrganisations) {
      return [];
    }

    const { data: organisationsPage } = await fate.readView(AdminOrganisationsPageView, adminOrganisations);

    const organisations = await Promise.all(
      organisationsPage.organisations.items.map(
        async ({ node }) => (await fate.readView(AdminOrganisationRowView, node)).data,
      ),
    );

    return organisations.map((organisation) =>
      toOption({
        id: organisation.id,
        name: organisation.name,
        url: organisation.url,
      }),
    );
  };

  return (
    <MultiSelect
      className={className}
      data-testid={dataTestId}
      commandProps={{ label: 'Select organisations' }}
      inputProps={{ 'aria-label': 'Select organisations' }}
      placeholder="Search organisations by name, ID or owner email"
      value={selectedOrganisations.map(toOption)}
      onChange={(options) => onChange(options.map(fromOption))}
      onSearch={handleSearch}
      triggerSearchOnFocus
      hideClearAllButton
      hidePlaceholderWhenSelected
      delay={300}
      loadingIndicator={<p className="py-4 text-center text-muted-foreground text-sm">Loading...</p>}
      emptyIndicator={<p className="py-4 text-center text-muted-foreground text-sm">No organisations found</p>}
    />
  );
};
