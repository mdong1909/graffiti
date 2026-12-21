import { getAppUrl, getBasePath } from '../constants/app';

export const getBaseUrl = () => {
  if (typeof window !== 'undefined') {
    return getBasePath();
  }

  return getAppUrl();
};
