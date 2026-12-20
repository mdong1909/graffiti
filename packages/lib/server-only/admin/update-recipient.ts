import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { SigningStatus } from '@graffiti/db/enums';
import type { RecipientRole } from '@graffiti/db/enums';
import { recipients } from '@graffiti/db/schema';

import { AppError, AppErrorCode } from '../../errors/app-error';

export type UpdateRecipientOptions = {
  id: number;
  name: string | undefined;
  email: string | undefined;
  role: RecipientRole | undefined;
};

export const updateRecipient = async ({ id, name, email, role }: UpdateRecipientOptions) => {
  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.id, id),
  });

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Recipient not found',
    });
  }

  if (recipient.signingStatus === SigningStatus.SIGNED) {
    throw new Error('Cannot update a recipient that has already signed.');
  }

  const [updatedRecipient] = await db
    .update(recipients)
    .set({
      name,
      email: email?.toLowerCase(),
      role,
    })
    .where(eq(recipients.id, id))
    .returning();

  return updatedRecipient;
};
