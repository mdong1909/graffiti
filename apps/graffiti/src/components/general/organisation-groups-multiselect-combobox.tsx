import { OrganisationGroupType } from '@graffiti/db/enums';
import { MultiSelect } from '@graffiti/ui/primitives/multiselect';
import type { Option } from '@graffiti/ui/primitives/multiselect';
import { useFateClient } from 'react-fate';
import { fetchOrganisationGroups } from '~/client/organisation/fetch-organisation-pages';

export type OrganisationGroupOption = {
  /** Organisation group ID. */
  id: string;
  name: string;
};

type OrganisationGroupsMultiSelectComboboxProps = {
  organisationId: string;
  /**
   * Currently selected groups. Must include name so chips render with
   * proper labels even before the first server search returns results.
   */
  selectedGroups: Array<OrganisationGroupOption>;
  onChange: (groups: Array<OrganisationGroupOption>) => void;
  /**
   * If set, organisation groups already attached to this team are filtered
   * out of the search results server-side. Used by "add groups to team" flows.
   */
  excludeTeamId?: number;
  /**
   * Restrict search to specific group types. Defaults to CUSTOM groups only,
   * matching how groups are managed in the organisation settings UI.
   */
  types?: Array<OrganisationGroupType>;
  /** Number of groups to fetch per search call. Defaults to the schema cap (100). */
  perPage?: number;
  className?: string;
  dataTestId?: string;
};

const toOption = (group: OrganisationGroupOption): Option => ({
  value: group.id,
  label: group.name,
  groupName: group.name,
});

const fromOption = (option: Option): OrganisationGroupOption => ({
  id: option.value,
  name: typeof option.groupName === 'string' ? option.groupName : option.label,
});

/**
 * Searchable multi-select combobox for picking organisation groups,
 * backed by fate's `organisationGroups` root with server-side search.
 *
 * Renders selected groups as chips and supports an unbounded number of
 * organisation groups (paged out via debounced server queries).
 */
export const OrganisationGroupsMultiSelectCombobox = ({
  organisationId,
  selectedGroups,
  onChange,
  excludeTeamId,
  types = [OrganisationGroupType.CUSTOM],
  perPage = 100,
  className,
  dataTestId,
}: OrganisationGroupsMultiSelectComboboxProps) => {
  const fate = useFateClient();

  const handleSearch = async (query: string): Promise<Array<Option>> => {
    const result = await fetchOrganisationGroups(fate, {
      organisationId,
      query,
      page: 1,
      perPage,
      types,
      excludeTeamId,
    });

    return result.groups.items.map(({ node: group }) =>
      toOption({
        id: group.id,
        name: group.name ?? '',
      }),
    );
  };

  return (
    <MultiSelect
      className={className}
      data-testid={dataTestId}
      commandProps={{ label: 'Select groups' }}
      inputProps={{ 'aria-label': 'Select groups' }}
      placeholder="Search groups by name"
      value={selectedGroups.map(toOption)}
      onChange={(options) => onChange(options.map(fromOption))}
      onSearch={handleSearch}
      triggerSearchOnFocus
      hideClearAllButton
      hidePlaceholderWhenSelected
      delay={300}
      loadingIndicator={<p className="py-4 text-center text-muted-foreground text-sm">Loading...</p>}
      emptyIndicator={<p className="py-4 text-center text-muted-foreground text-sm">No groups found</p>}
    />
  );
};
