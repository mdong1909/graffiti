import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { PASSKEY_TIMEOUT } from "@graffiti/shared/constants/auth.ts";

/**
 * Extracts common fields to identify the RP (relying party)
 */
export const getAuthenticatorOptions = () => {
  const webAppBaseUrl = new URL(getAppUrl());
  const rpId = webAppBaseUrl.hostname;

  return {
    rpName: "Graffiti",
    rpId,
    origin: getAppUrl(),
    timeout: PASSKEY_TIMEOUT,
  };
};
