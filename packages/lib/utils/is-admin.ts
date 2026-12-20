import { Role } from '@graffiti/db/enums';
import type { User } from '@graffiti/db/types';

export const isAdmin = (user: Pick<User, 'roles'>) => user.roles.includes(Role.ADMIN);
