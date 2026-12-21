import { getAppUrl } from '@graffiti/lib/constants/app';
import { getDocumentByAccessToken } from '@graffiti/lib/server-only/document/get-document-by-access-token';
import { defineHandler, defineHead } from 'void';
import type { InferProps } from 'void';

export type Props = InferProps<typeof loader>;

const CRAWLER_USER_AGENT = /bot|facebookexternalhit|WhatsApp|google|bing|duckduckbot|MetaInspector/i;

export const loader = defineHandler(async (c) => {
  const slug = c.req.param('slug');

  if (!slug) {
    return c.notFound();
  }

  if (slug.startsWith('qr_')) {
    const document = await getDocumentByAccessToken({ token: slug });

    if (!document) {
      return c.redirect('/');
    }

    return {
      document,
      token: slug,
    };
  }

  const userAgent = c.req.header('User-Agent') ?? '';

  if (CRAWLER_USER_AGENT.test(userAgent)) {
    return {
      document: null,
      token: null,
    };
  }

  // Is hardcoded because this whole meta is hardcoded anyway for Graffiti.
  return c.redirect('https://documenso.com');
});

export const head = defineHead<Props>((c) => {
  const slug = c.req.param('slug') ?? '';

  if (slug.startsWith('qr_')) {
    return {};
  }

  const imageUrl = `${getAppUrl()}/share/${slug}/opengraph`;

  return {
    title: 'Share',
    meta: [
      { name: 'description', content: 'I just signed a document in style with Graffiti!' },
      { property: 'og:title', content: 'Graffiti - Join the open source signing revolution' },
      { property: 'og:description', content: 'I just signed with Graffiti!' },
      { property: 'og:type', content: 'website' },
      { property: 'og:image', content: imageUrl },
      { name: 'twitter:site', content: '@documenso' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:image', content: imageUrl },
      { name: 'twitter:description', content: 'I just signed with Graffiti!' },
    ],
  };
});
