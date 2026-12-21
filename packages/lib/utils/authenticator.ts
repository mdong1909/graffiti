import { getAppUrl } from '../constants/app';
import { PASSKEY_TIMEOUT } from '../constants/auth';

/**
 * Extracts common fields to identify the RP (relying party)
 */
export const getAuthenticatorOptions = () => {
  const webAppBaseUrl = new URL(getAppUrl());
  const rpId = webAppBaseUrl.hostname;

  return {
    rpName: 'Graffiti',
    rpId,
    origin: getAppUrl(),
    timeout: PASSKEY_TIMEOUT,
  };
};
