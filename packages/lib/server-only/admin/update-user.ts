import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import type { Role } from '@graffiti/db/enums';
import { users } from '@graffiti/db/schema';

import { AppError, AppErrorCode } from '../../errors/app-error';

export type UpdateUserOptions = {
  id: number;
  name: string | null | undefined;
  email: string | undefined;
  roles: Array<Role> | undefined;
};

export const updateUser = async ({ id, name, email, roles }: UpdateUserOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
    columns: {
      email: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'User not found',
    });
  }

  // The admin form resubmits the stored email on every save. Leave it untouched when unchanged
  // so a legacy mixed-case account that has a lowercase twin can still have its name or roles edited.
  const hasEmailChanged = email !== undefined && email !== user.email;

  await db
    .update(users)
    .set({
      name,
      email: hasEmailChanged ? email.toLowerCase() : undefined,
      roles,
    })
    .where(eq(users.id, id));
};
