import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import type { useFateClient } from 'react-fate';

import type { TOrganisationGroupsFilters, TOrganisationMembersFilters } from './views';
import {
  OrganisationGroupsPageView,
  OrganisationMembersPageView,
  organisationGroupsRequest,
  organisationMembersRequest,
} from './views';

type FateClient = ReturnType<typeof useFateClient>;

/**
 * A page of organisation members read outside render, for a search box. Throws `NOT_FOUND` for an organisation the
 * viewer is not a member of.
 */
export const fetchOrganisationMembers = async (fate: FateClient, filters: TOrganisationMembersFilters) => {
  const { organisationMembers } = await fate.request(organisationMembersRequest(filters), {
    mode: 'network-only',
  });

  if (!organisationMembers) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const { data } = await fate.readView(OrganisationMembersPageView, organisationMembers);

  return data;
};

/**
 * A page of organisation groups read outside render, for a search box. Throws `NOT_FOUND` for an organisation the
 * viewer is not a member of.
 */
export const fetchOrganisationGroups = async (fate: FateClient, filters: TOrganisationGroupsFilters) => {
  const { organisationGroups } = await fate.request(organisationGroupsRequest(filters), {
    mode: 'network-only',
  });

  if (!organisationGroups) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const { data } = await fate.readView(OrganisationGroupsPageView, organisationGroups);

  return data;
};
