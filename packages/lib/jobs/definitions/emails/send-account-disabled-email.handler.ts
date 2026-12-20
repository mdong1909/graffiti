import { db } from '@graffiti/db';
import { users } from '@graffiti/db/schema';
import { mailer } from '@graffiti/email/mailer';
import { AccountDisabledEmailTemplate } from '@graffiti/email/templates/account-disabled';
import { eq } from 'drizzle-orm';
import { createElement } from 'react';
import { AppError, AppErrorCode } from '../../../errors/app-error';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../../constants/app';
import { GRAFFITI_INTERNAL_EMAIL } from '../../../constants/email';
import { renderEmail } from '../../../utils/render-email';
import type { JobRunIO } from '../../client/_internal/job';
import type { TSendAccountDisabledEmailJobDefinition } from './send-account-disabled-email';

/**
 * Sent via the internal mailer rather than the organisation's email context since
 * the organisation's emails are blocked once the owner is disabled.
 */
export const run = async ({ payload, io }: { payload: TSendAccountDisabledEmailJobDefinition; io: JobRunIO }) => {
  const { userId } = payload;

  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      id: true,
      email: true,
      name: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'User not found' });
  }

  const assetBaseUrl = NEXT_PUBLIC_WEBAPP_URL() || 'http://localhost:3000';

  await io.runTask('send-account-disabled-user-email', async () => {
    const template = createElement(AccountDisabledEmailTemplate, {
      assetBaseUrl,
    });

    const [html, text] = await Promise.all([renderEmail(template), renderEmail(template, { plainText: true })]);

    await mailer.sendMail({
      to: {
        address: user.email,
        name: user.name || '',
      },
      from: GRAFFITI_INTERNAL_EMAIL,
      subject: 'Your Graffiti account has been disabled',
      html,
      text,
    });
  });
};
