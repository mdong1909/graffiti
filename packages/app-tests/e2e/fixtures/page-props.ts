import type { APIRequestContext } from '@playwright/test';
import { unflatten } from 'devalue';
import { getAppUrl } from './app-url';

type PagePropsResult =
  | { type: 'page'; props: Record<string, unknown> }
  | { type: 'redirect'; location: string; status: number };

const PAGE_DATA_PATTERN = /<script id="__VOID_PAGE_DATA__" type="application\/json">(.*?)<\/script>/s;

/**
 * Reads what a page's loader handed to the page, from the data Void embeds in the server-rendered HTML.
 * A loader that redirects comes back as `redirect`, so tests can tell a signer who is not up yet from
 * one who sees the page.
 */
const getPageProps = async (request: APIRequestContext, path: string): Promise<PagePropsResult> => {
  const response = await request.get(`${getAppUrl()}${path}`, { maxRedirects: 0 });

  if (response.status() >= 300 && response.status() < 400) {
    return { type: 'redirect', location: response.headers().location ?? '', status: response.status() };
  }

  const match = PAGE_DATA_PATTERN.exec(await response.text());

  if (!match) {
    throw new Error(`${path} answered ${response.status()} without page data`);
  }

  const pageData: { data: Parameters<typeof unflatten>[0] } = JSON.parse(match[1]);

  return { type: 'page', props: unflatten(pageData.data).props };
};

type IdList = Array<{ id: number }>;

/**
 * What the signing page gives an assistant on a version 1 envelope: the recipients they may assist and the fields they may see.
 * `null` when the loader sends them to the waiting page because it is not their step yet.
 */
export const getAssistantSigningView = async (request: APIRequestContext, token: string) => {
  const result = await getPageProps(request, `/sign/${token}`);

  if (result.type === 'redirect') {
    if (!result.location.endsWith(`/sign/${token}/waiting`)) {
      throw new Error(`The signing page redirected to ${result.location}`);
    }

    return null;
  }

  const { allRecipients, fields } = result.props.payload as { allRecipients: IdList; fields: IdList };

  return {
    recipientIds: allRecipients.map((recipient) => recipient.id),
    fieldIds: fields.map((field) => field.id),
  };
};
