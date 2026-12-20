import { db } from '@graffiti/db';
import { users } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';

export interface GetUserByIdOptions {
  id: number;
}

export const getUserById = async ({ id }: GetUserByIdOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
    columns: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      roles: true,
      disabled: true,
      twoFactorEnabled: true,
      signature: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  return user;
};
