import { getAppUrl } from '../constants/app';

export const formatAvatarUrl = (imageId?: string | null) => {
  if (!imageId) {
    return undefined;
  }

  return `${getAppUrl()}/api/avatar/${imageId}`;
};
