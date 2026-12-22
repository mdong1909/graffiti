import { getAppUrl } from "../constants/app.ts";

export const formatAvatarUrl = (imageId?: string | null) => {
  if (!imageId) {
    return undefined;
  }

  return `${getAppUrl()}/api/avatar/${imageId}`;
};
