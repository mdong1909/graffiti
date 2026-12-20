import { mailer } from '@documenso/email/mailer';
import { OrganisationDeleteEmailTemplate } from '@documenso/email/templates/organisation-delete';
import { createElement } from 'react';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../constants/app';
import { DOCUMENSO_INTERNAL_EMAIL } from '../../constants/email';
import { renderEmail } from '../../utils/render-email';
import type { EmailContextResponse } from '../email/get-email-context';

export type SendOrganisationDeleteEmailOptions = {
  email: string;
  organisationName: string;
  deletedByAdmin?: boolean;
  emailContext: Omit<EmailContextResponse, 'emailTransport'>;
};

/**
 * Sends an "organisation deleted" notification email.
 */
export const sendOrganisationDeleteEmail = async ({
  email,
  organisationName,
  deletedByAdmin = false,
  emailContext,
}: SendOrganisationDeleteEmailOptions) => {
  const template = createElement(OrganisationDeleteEmailTemplate, {
    assetBaseUrl: NEXT_PUBLIC_WEBAPP_URL(),
    organisationName,
    deletedByAdmin,
  });

  const { branding } = emailContext;

  const [html, text] = await Promise.all([
    renderEmail(template, { branding }),
    renderEmail(template, { branding, plainText: true }),
  ]);

  // This is sent through the global Documenso mailer (the org's transport is
  // intentionally not used during deletion), so use the Documenso sender to keep
  // the From-address aligned with the sending infrastructure (SPF/DKIM). Note the
  // org's `senderEmail` on `emailContext` could be a custom transport address.
  await mailer.sendMail({
    to: email,
    from: DOCUMENSO_INTERNAL_EMAIL,
    subject: `Organisation "${organisationName}" has been deleted`,
    html,
    text,
  });
};
