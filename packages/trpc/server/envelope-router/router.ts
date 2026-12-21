import { router } from '../trpc';
import { findAttachmentsRoute } from './attachment/find-attachments';
import { deleteEnvelopeItemRoute } from './delete-envelope-item';
import { getEnvelopeFieldSignaturesRoute } from './envelope-fields/get-envelope-field-signatures';
import { reportRecipientRoute } from './envelope-recipients/report-recipient';
import { getEditorEnvelopeRoute } from './get-editor-envelope';
import { getEnvelopeItemsByTokenRoute } from './get-envelope-items-by-token';
import { replaceEnvelopeItemPdfRoute } from './replace-envelope-item-pdf';
import { setEnvelopeContentsRoute } from './set-envelope-contents';
import { setEnvelopeFieldsRoute } from './set-envelope-fields';
import { setEnvelopeRecipientsRoute } from './set-envelope-recipients';
import { signEnvelopeFieldRoute } from './sign-envelope-field';
import { signingStatusEnvelopeRoute } from './signing-status-envelope';
import { updateEnvelopeItemsRoute } from './update-envelope-items';
import { uploadEnvelopeContentImageRoute } from './upload-envelope-content-image';

/**
 * Note: The order of the routes is important for public API routes.
 *
 * Example: GET /envelope/attachment must appear before GET /envelope/:id
 */
export const envelopeRouter = router({
  attachment: {
    find: findAttachmentsRoute,
  },
  item: {
    getManyByToken: getEnvelopeItemsByTokenRoute,
    updateMany: updateEnvelopeItemsRoute,
    delete: deleteEnvelopeItemRoute,
    replacePdf: replaceEnvelopeItemPdfRoute,
  },
  recipient: {
    set: setEnvelopeRecipientsRoute,
    report: reportRecipientRoute,
  },
  field: {
    getSignatures: getEnvelopeFieldSignaturesRoute,
    set: setEnvelopeFieldsRoute,
    sign: signEnvelopeFieldRoute,
  },
  content: {
    set: setEnvelopeContentsRoute,
    uploadImage: uploadEnvelopeContentImageRoute,
  },
  editor: {
    get: getEditorEnvelopeRoute,
  },
  signingStatus: signingStatusEnvelopeRoute,
});
