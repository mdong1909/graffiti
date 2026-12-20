import { router } from '../trpc';
import { accessAuthRequest2FAEmailRoute } from './access-auth-request-2fa-email';
import { accessAuthRequestExternal2FACodeRoute } from './access-auth-request-external-2fa-code';
import { createDocumentRoute } from './create-document';
import { deleteDocumentRoute } from './delete-document';
import { downloadDocumentAuditLogsRoute } from './download-document-audit-logs';
import { downloadDocumentCertificateRoute } from './download-document-certificate';
import { findDocumentAuditLogsRoute } from './find-document-audit-logs';
import { findDocumentsRoute } from './find-documents';
import { findDocumentsInternalRoute } from './find-documents-internal';
import { findInboxRoute } from './find-inbox';
import { getDocumentRoute } from './get-document';
import { getInboxCountRoute } from './get-inbox-count';
import { redistributeDocumentRoute } from './redistribute-document';
import { searchDocumentRoute } from './search-document';
import { shareDocumentRoute } from './share-document';
import { updateDocumentRoute } from './update-document';

export const documentRouter = router({
  get: getDocumentRoute,
  find: findDocumentsRoute,
  create: createDocumentRoute,
  update: updateDocumentRoute,
  delete: deleteDocumentRoute,
  downloadCertificate: downloadDocumentCertificateRoute,
  redistribute: redistributeDocumentRoute,
  search: searchDocumentRoute,
  share: shareDocumentRoute,

  // Deprecated endpoints which need to be removed in the future.

  // Internal document routes for custom frontend requests.
  findDocumentsInternal: findDocumentsInternalRoute,

  accessAuth: router({
    request2FAEmail: accessAuthRequest2FAEmailRoute,
    requestExternal2FACode: accessAuthRequestExternal2FACodeRoute,
  }),

  auditLog: {
    find: findDocumentAuditLogsRoute,
    download: downloadDocumentAuditLogsRoute,
  },
  inbox: router({
    find: findInboxRoute,
    getCount: getInboxCountRoute,
  }),
  attachment: {},
});
