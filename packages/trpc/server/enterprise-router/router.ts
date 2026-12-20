import { router } from '../trpc';
import { cscSignEnvelopeRoute } from './csc-sign-envelope';
import { declineLinkOrganisationAccountRoute } from './decline-link-organisation-account';
import { getOrganisationAuthenticationPortalRoute } from './get-organisation-authentication-portal';
import { linkOrganisationAccountRoute } from './link-organisation-account';
import { updateOrganisationAuthenticationPortalRoute } from './update-organisation-authentication-portal';

export const enterpriseRouter = router({
  organisation: {
    authenticationPortal: {
      get: getOrganisationAuthenticationPortalRoute,
      update: updateOrganisationAuthenticationPortalRoute,
      linkAccount: linkOrganisationAccountRoute,
      declineLinkAccount: declineLinkOrganisationAccountRoute,
    },
  },
  csc: {
    signEnvelope: cscSignEnvelopeRoute,
  },
});
