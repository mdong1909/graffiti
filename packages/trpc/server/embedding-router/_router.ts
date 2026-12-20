import { router } from '../trpc';
import { createEmbeddingDocumentRoute } from './create-embedding-document';
import { createEmbeddingEnvelopeRoute } from './create-embedding-envelope';
import { createEmbeddingPresignTokenRoute } from './create-embedding-presign-token';
import { getMultiSignDocumentRoute } from './get-multi-sign-document';
import { persistEmbedSignatureRoute } from './persist-embed-signature';
import { updateEmbeddingDocumentRoute } from './update-embedding-document';
import { updateEmbeddingEnvelopeRoute } from './update-embedding-envelope';
import { verifyEmbeddingPresignTokenRoute } from './verify-embedding-presign-token';

export const embeddingPresignRouter = router({
  createEmbeddingPresignToken: createEmbeddingPresignTokenRoute,
  verifyEmbeddingPresignToken: verifyEmbeddingPresignTokenRoute,
  createEmbeddingEnvelope: createEmbeddingEnvelopeRoute,
  createEmbeddingDocument: createEmbeddingDocumentRoute,
  updateEmbeddingEnvelope: updateEmbeddingEnvelopeRoute,
  updateEmbeddingDocument: updateEmbeddingDocumentRoute,
  getMultiSignDocument: getMultiSignDocumentRoute,
  persistEmbedSignature: persistEmbedSignatureRoute,
});
