import { sendMail } from '@graffiti/email/mailer';
import { OrganisationDeleteEmailTemplate } from '@graffiti/email/templates/organisation-delete';
import { createElement } from 'react';

import { getAppUrl } from '../../constants/app';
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
    assetBaseUrl: getAppUrl(),
    organisationName,
    deletedByAdmin,
  });

  const { branding } = emailContext;

  await sendMail({
    to: email,
    subject: `Organisation "${organisationName}" has been deleted`,
    react: template,
    branding,
  });
};
