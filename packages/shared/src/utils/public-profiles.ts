import { getAppUrl } from "../constants/app.ts";

export const formatUserProfilePath = (
  profileUrl: string,
  options: { excludeBaseUrl?: boolean } = {},
) => {
  return `${!options?.excludeBaseUrl ? getAppUrl() : ""}/p/${profileUrl}`;
};
