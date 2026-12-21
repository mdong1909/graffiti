import { getAppUrl } from '../../../constants/app';
import { getConfig } from '../../../utils/config';

const LEGACY_SERVICE_ACCOUNT_EMAIL = 'serviceaccount@documenso.com';

export const legacyServiceAccountEmail = () => {
  try {
    const configuredEmail = getConfig().LEGACY_SERVICE_ACCOUNT_EMAIL;

    if (configuredEmail) {
      return configuredEmail;
    }

    const { hostname } = new URL(getAppUrl());

    return `serviceaccount@${hostname}`;
  } catch {
    return LEGACY_SERVICE_ACCOUNT_EMAIL;
  }
};
