import { useSearchParams } from '../use-search-params';
import { parsePagingSearchParams, subscriptionClaimsRequest } from './organisations-views';

/**
 * The claims table's request, from the URL, for the table and for the dialogs that refetch it after a change.
 */
export const useSubscriptionClaimsRequest = () => {
  const [searchParams] = useSearchParams();

  return subscriptionClaimsRequest(parsePagingSearchParams(searchParams));
};
