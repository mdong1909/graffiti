import { resolveEmailBrandingColors } from '@documenso/lib/utils/email-branding-colors';
import { renderEmail } from '@documenso/lib/utils/render-email';

import { z } from 'zod';
import { getTemplate } from '../lib/templates';
import type { Route } from './+types/api.render';

const ZPropValueSchema = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]).optional();

const ZRenderRequestBodySchema = z.object({
  slug: z.string(),
  props: z.record(z.string(), ZPropValueSchema),
  colors: z.record(z.string(), z.string()).nullish(),
  assetBaseUrl: z.string(),
});

/**
 * POST /api/render — render an email template to HTML via the REAL production
 * pipeline (`renderEmail`), so brand-colour injection matches a
 * live send. Returns `text/html` for the client to drop into an iframe srcDoc.
 */
export const action = async ({ request }: Route.ActionArgs) => {
  const body = ZRenderRequestBodySchema.parse(await request.json());

  const template = getTemplate(body.slug);

  if (!template) {
    return new Response(JSON.stringify({ error: `Unknown template: ${body.slug}` }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Resolve brand colours through the same resolver production uses, so the
  // preview applies the same per-token fallbacks as a live send.
  const brandingColors =
    body.colors && Object.keys(body.colors).length > 0 ? resolveEmailBrandingColors(body.colors) : null;

  const Component = template.component;
  const element = <Component {...body.props} assetBaseUrl={body.assetBaseUrl} />;

  const html = await renderEmail(element, {
    branding: brandingColors
      ? {
          brandingEnabled: true,
          brandingUrl: '',
          brandingLogo: '',
          brandingCompanyDetails: '',
          brandingHidePoweredBy: false,
          brandingColors,
        }
      : undefined,
  });

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
};
