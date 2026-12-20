import { db } from '@graffiti/db';
import { users } from '@graffiti/db/schema';
import { compare } from '@node-rs/bcrypt';
import { eq } from 'drizzle-orm';

type VerifyPasswordOptions = {
  userId: number;
  password: string;
};

export const verifyPassword = async ({ userId, password }: VerifyPasswordOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });

  if (!user || !user.password) {
    return false;
  }

  return await compare(password, user.password);
};
