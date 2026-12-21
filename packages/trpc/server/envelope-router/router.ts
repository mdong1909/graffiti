import { router } from '../trpc';
import { deleteEnvelopeItemRoute } from './delete-envelope-item';
import { getEnvelopeFieldSignaturesRoute } from './envelope-fields/get-envelope-field-signatures';
import { getEditorEnvelopeRoute } from './get-editor-envelope';
import { replaceEnvelopeItemPdfRoute } from './replace-envelope-item-pdf';
import { setEnvelopeContentsRoute } from './set-envelope-contents';
import { setEnvelopeFieldsRoute } from './set-envelope-fields';
import { setEnvelopeRecipientsRoute } from './set-envelope-recipients';
import { updateEnvelopeItemsRoute } from './update-envelope-items';
import { uploadEnvelopeContentImageRoute } from './upload-envelope-content-image';

/**
 * Note: The order of the routes is important for public API routes.
 *
 * Example: GET /envelope/attachment must appear before GET /envelope/:id
 */
export const envelopeRouter = router({
  item: {
    updateMany: updateEnvelopeItemsRoute,
    delete: deleteEnvelopeItemRoute,
    replacePdf: replaceEnvelopeItemPdfRoute,
  },
  recipient: {
    set: setEnvelopeRecipientsRoute,
  },
  field: {
    getSignatures: getEnvelopeFieldSignaturesRoute,
    set: setEnvelopeFieldsRoute,
  },
  content: {
    set: setEnvelopeContentsRoute,
    uploadImage: uploadEnvelopeContentImageRoute,
  },
  editor: {
    get: getEditorEnvelopeRoute,
  },
});
