import type { User } from '@graffiti/db/types';

import { GRAFFITI_ENCRYPTION_KEY } from '../../constants/crypto';

type IsTwoFactorAuthenticationEnabledOptions = {
  user: User;
};

export const isTwoFactorAuthenticationEnabled = ({ user }: IsTwoFactorAuthenticationEnabledOptions) => {
  return user.twoFactorEnabled && typeof GRAFFITI_ENCRYPTION_KEY === 'string';
};
