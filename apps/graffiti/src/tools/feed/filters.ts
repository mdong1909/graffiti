import { urlInteger } from "../../client/url/use-url-filters";

/** What the feed's address holds. */
export const FEED_URL_FILTERS = {
  page: urlInteger,
  perPage: urlInteger,
};
