import type { APIRequestContext } from '@playwright/test';
import { getAppUrl } from './app-url';
import { WEBAPP_ORIGIN_HEADERS } from './authentication';

export const trpcMutation = async (request: APIRequestContext, procedure: string, input: Record<string, unknown>) => {
  return await request.post(`${getAppUrl()}/api/trpc/${procedure}`, {
    headers: { ...WEBAPP_ORIGIN_HEADERS, 'content-type': 'application/json' },
    data: JSON.stringify({ json: input }),
  });
};

type CompleteWithTokenOptions = {
  token: string;
  envelopeId: string;
  nextSigner?: { email: string; name: string };
};

/**
 * Completes a document the way the signing page does, through the token route a recipient calls
 * without a session. Throws when the server refuses.
 */
export const completeDocumentWithTokenViaApi = async (
  request: APIRequestContext,
  { token, envelopeId, nextSigner }: CompleteWithTokenOptions,
) => {
  const response = await trpcMutation(request, 'recipient.completeDocumentWithToken', {
    token,
    envelopeId,
    nextSigner,
  });

  if (!response.ok()) {
    throw new Error(`recipient.completeDocumentWithToken failed with ${response.status()}: ${await response.text()}`);
  }
};
