/** The most vendors one search shows, which leaves room for the files under them. */
export const VENDOR_SEARCH_LIMIT = 4;

export type FoundVendor = {
  id: string;
  name: string;
  /** What it does, or what matched when its name didn't. */
  about: string;
  isArchived: boolean;
};
