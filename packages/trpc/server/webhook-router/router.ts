import { router } from '../trpc';
import { createExternal2FAEndpointRoute } from './create-external-2fa-endpoint';
import { deleteExternal2FAEndpointRoute } from './delete-external-2fa-endpoint';
import { getExternal2FAEndpointRoute } from './get-external-2fa-endpoint';
import { testExternal2FAEndpointRoute } from './test-external-2fa-endpoint';
import { updateExternal2FAEndpointRoute } from './update-external-2fa-endpoint';

export const webhookRouter = router({
  external2FAEndpoint: {
    get: getExternal2FAEndpointRoute,
    create: createExternal2FAEndpointRoute,
    update: updateExternal2FAEndpointRoute,
    delete: deleteExternal2FAEndpointRoute,
    test: testExternal2FAEndpointRoute,
  },
});
