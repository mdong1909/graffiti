import { useSearchParams } from "./use-search-params";

export const useUpdateSearchParams = () => {
  const [, setSearchParams] = useSearchParams();

  return (params: Record<string, string | number | boolean | null | undefined>) => {
    // The router's query can lag behind a filter update that has not landed yet.
    const nextSearchParams = new URLSearchParams(window.location.search);

    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null) {
        nextSearchParams.delete(key);
      } else {
        nextSearchParams.set(key, String(value));
      }
    });

    void setSearchParams(nextSearchParams);
  };
};
