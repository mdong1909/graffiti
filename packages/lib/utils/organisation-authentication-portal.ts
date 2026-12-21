import { getAppUrl } from '../constants/app';

export const formatOrganisationLoginUrl = (organisationUrl: string) => {
  return getAppUrl() + formatOrganisationLoginPath(organisationUrl);
};

const formatOrganisationLoginPath = (organisationUrl: string) => {
  return `/o/${organisationUrl}/signin`;
};

export const formatOrganisationCallbackUrl = (organisationUrl: string) => {
  return `${getAppUrl()}/api/auth/callback/oidc/org/${organisationUrl}`;
};
