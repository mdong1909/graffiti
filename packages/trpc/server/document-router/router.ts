import { router } from '../trpc';
import { accessAuthRequest2FAEmailRoute } from './access-auth-request-2fa-email';
import { accessAuthRequestExternal2FACodeRoute } from './access-auth-request-external-2fa-code';
import { shareDocumentRoute } from './share-document';

export const documentRouter = router({
  share: shareDocumentRoute,

  accessAuth: router({
    request2FAEmail: accessAuthRequest2FAEmailRoute,
    requestExternal2FACode: accessAuthRequestExternal2FACodeRoute,
  }),
});
