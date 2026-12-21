import { useFateClient, useRefetch, useView } from 'react-fate';
import { usePageRequest } from 'void-fate/react';

import { unwrapMutation } from '../fate/unwrap-mutation';
import { parseCssWarnings, toOrganisationGlobalSettings } from './organisation-settings';
import { OrganisationSettingsView, organisationSettingsRequest, SavedOrganisationSettingsView } from './views';

/**
 * The organisation's settings for a settings page whose loader prefetched `organisationSettingsRequest`.
 */
export const useOrganisationSettings = (orgUrl: string) => {
  const request = organisationSettingsRequest(orgUrl);

  const { organisation: organisationRef } = usePageRequest(request);
  const refetch = useRefetch(request);
  const organisation = useView(OrganisationSettingsView, organisationRef);

  return {
    settings: organisation?.settings ? toOrganisationGlobalSettings(organisation.settings) : null,
    refetch,
  };
};

type UpdateOrganisationSettingsInput = Parameters<
  ReturnType<typeof useFateClient>['mutations']['organisation']['updateSettings']
>[0]['input'];

/**
 * Saves organisation settings. The answer carries the saved settings, so pages reading them update without a
 * refetch.
 */
export const useUpdateOrganisationSettings = () => {
  const fate = useFateClient();

  return async (input: UpdateOrganisationSettingsInput) => {
    const saved = await unwrapMutation(
      fate.mutations.organisation.updateSettings({
        input,
        view: SavedOrganisationSettingsView,
      }),
    );

    return {
      cssWarnings: typeof saved.cssWarnings === 'string' ? parseCssWarnings(saved.cssWarnings) : [],
    };
  };
};
