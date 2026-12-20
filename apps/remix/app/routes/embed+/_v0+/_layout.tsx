import { useAnalytics } from '@documenso/lib/client-only/hooks/use-analytics';
import { Trans } from '@lingui/react/macro';
import type { Signature } from '@prisma/client';
import { useEffect } from 'react';
import { isRouteErrorResponse, Outlet, useRouteError } from 'react-router';
import { z } from 'zod';

import { logger } from '@documenso/lib/utils/logger';
import { EmbedAuthenticationRequired } from '~/components/embed/embed-authentication-required';
import { EmbedCscAuthenticationRequired } from '~/components/embed/embed-csc-authentication-required';
import { EmbedDocumentCompleted } from '~/components/embed/embed-document-completed';
import { EmbedDocumentRejected } from '~/components/embed/embed-document-rejected';
import { EmbedDocumentWaitingForTurn } from '~/components/embed/embed-document-waiting-for-turn';
import { EmbedPaywall } from '~/components/embed/embed-paywall';
import { EmbedRecipientExpired } from '~/components/embed/embed-recipient-expired';
import { EmbedSenderDisabled } from '~/components/embed/embed-sender-disabled';
import { DirectTemplateInvalidPageView } from '~/components/general/direct-template/direct-template-invalid-page';

// Note: CSP (`frame-ancestors *`), `Referrer-Policy`, and
// `X-Content-Type-Options` are now emitted globally by
// `securityHeadersMiddleware` for any path under `/embed`. See
// `apps/remix/server/security-headers.ts`.
//
// The previous `Access-Control-Allow-*` headers here only ever applied to
// HTML page renders, where CORS preflight does not apply, so they were a
// no-op and have been dropped along with the rest of `headers()`.

// Route error data comes from loader throws across the embed routes; parse it before reading it.
const ZEmbedErrorDataSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('embed-authentication-required'),
    email: z.string().optional(),
  }),
  z.object({
    type: z.literal('embed-csc-authentication-required'),
    token: z.string(),
    blockedCode: z.string().optional(),
  }),
  z.object({
    type: z.literal('embed-paywall'),
  }),
  z.object({
    type: z.literal('embed-waiting-for-turn'),
  }),
  z.object({
    type: z.literal('embed-recipient-expired'),
  }),
  z.object({
    type: z.literal('embed-sender-disabled'),
  }),
  z.object({
    type: z.literal('embed-document-rejected'),
  }),
  z.object({
    type: z.literal('embed-document-completed'),
    name: z.string().optional(),
    signature: z.custom<Signature>((value) => typeof value === 'object' && value !== null).optional(),
  }),
  z.object({
    type: z.literal('embed-direct-template-invalid'),
    reason: z.enum(['MISSING_SIGNATURE_FIELD', 'MISSING_CONTENT_IMAGE']),
  }),
]);

const parseEmbedErrorData = (data: unknown) => {
  const parsed = ZEmbedErrorDataSchema.safeParse(data);

  return parsed.success ? parsed.data : null;
};

export default function Layout() {
  return <Outlet />;
}

export function ErrorBoundary() {
  const analytics = useAnalytics();
  const error = useRouteError();

  logger.info({ routeError: error });

  useEffect(() => {
    const isExpectedEmbedResponse = isRouteErrorResponse(error) && parseEmbedErrorData(error.data) !== null;

    if (isExpectedEmbedResponse) {
      return;
    }

    analytics.captureException(error, { source: 'embed', location: 'embed_layout_boundary' });
  }, [error]);

  const errorData = isRouteErrorResponse(error) ? parseEmbedErrorData(error.data) : null;

  if (isRouteErrorResponse(error) && errorData) {
    if (error.status === 401 && errorData.type === 'embed-authentication-required') {
      return <EmbedAuthenticationRequired email={errorData.email} />;
    }

    if (error.status === 401 && errorData.type === 'embed-csc-authentication-required') {
      return <EmbedCscAuthenticationRequired token={errorData.token} blockedCode={errorData.blockedCode} />;
    }

    if (error.status === 403 && errorData.type === 'embed-paywall') {
      return <EmbedPaywall />;
    }

    if (error.status === 403 && errorData.type === 'embed-waiting-for-turn') {
      return <EmbedDocumentWaitingForTurn />;
    }

    if (error.status === 403 && errorData.type === 'embed-recipient-expired') {
      return <EmbedRecipientExpired />;
    }

    if (error.status === 403 && errorData.type === 'embed-sender-disabled') {
      return <EmbedSenderDisabled />;
    }

    // !: Not used at the moment, may be removed in the future.
    if (error.status === 403 && errorData.type === 'embed-document-rejected') {
      return <EmbedDocumentRejected />;
    }

    // !: Not used at the moment, may be removed in the future.
    if (error.status === 403 && errorData.type === 'embed-document-completed') {
      return <EmbedDocumentCompleted name={errorData.name} signature={errorData.signature} />;
    }

    if (error.status === 400 && errorData.type === 'embed-direct-template-invalid') {
      return <DirectTemplateInvalidPageView reason={errorData.reason} />;
    }
  }

  return (
    <div>
      <Trans>Not Found</Trans>
    </div>
  );
}
