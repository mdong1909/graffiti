import { router } from '../trpc';
import { cscSignEnvelopeRoute } from './csc-sign-envelope';
import { getOrganisationAuthenticationPortalRoute } from './get-organisation-authentication-portal';
import { updateOrganisationAuthenticationPortalRoute } from './update-organisation-authentication-portal';

export const enterpriseRouter = router({
  organisation: {
    authenticationPortal: {
      get: getOrganisationAuthenticationPortalRoute,
      update: updateOrganisationAuthenticationPortalRoute,
    },
  },
  csc: {
    signEnvelope: cscSignEnvelopeRoute,
  },
});
