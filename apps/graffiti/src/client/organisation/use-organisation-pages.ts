import { useCallback, useEffect, useRef, useState } from 'react';
import { useFateClient } from 'react-fate';

import { fetchOrganisationGroups, fetchOrganisationMembers } from './fetch-organisation-pages';
import type { TOrganisationGroupsFilters, TOrganisationMembersFilters } from './views';

type FetchState<T> = {
  data: T | undefined;
  isLoading: boolean;
  isError: boolean;
};

/**
 * A page of organisation data read in the browser for a component outside a fate page (a dialog, a form field).
 * `filters` of null reads nothing; `refetch` reads again.
 */
const useFetchedPage = <Filters, T>(
  fetchPage: (fate: ReturnType<typeof useFateClient>, filters: Filters) => Promise<T>,
  filters: Filters | null,
) => {
  const fate = useFateClient();
  const key = filters === null ? null : JSON.stringify(filters);

  // Callers build the filters on every render, so the effect runs when their JSON changes and reads them from here.
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const [state, setState] = useState<FetchState<T>>({
    data: undefined,
    isLoading: key !== null,
    isError: false,
  });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const currentFilters = filtersRef.current;

    if (key === null || currentFilters === null) {
      setState({
        data: undefined,
        isLoading: false,
        isError: false,
      });

      return;
    }

    let isCancelled = false;

    setState((current) => ({
      ...current,
      isLoading: true,
    }));

    fetchPage(fate, currentFilters)
      .then((data) => {
        if (!isCancelled) {
          setState({
            data,
            isLoading: false,
            isError: false,
          });
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setState({
            data: undefined,
            isLoading: false,
            isError: true,
          });
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [fate, fetchPage, key, version]);

  const refetch = useCallback(() => {
    setVersion((current) => current + 1);
  }, []);

  return {
    ...state,
    refetch,
  };
};

export const useOrganisationMembers = (filters: TOrganisationMembersFilters | null) =>
  useFetchedPage(fetchOrganisationMembers, filters);

export const useOrganisationGroups = (filters: TOrganisationGroupsFilters | null) =>
  useFetchedPage(fetchOrganisationGroups, filters);
