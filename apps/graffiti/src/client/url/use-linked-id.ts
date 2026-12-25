import { useState } from "react";

import { useSearchParams } from "./use-search-params";

/**
 * What's open on a page: what `param` in the address names, until something else is opened or it's closed. `clears`
 * are the parameters about the linked one, which go with it.
 */
export const useLinkedId = (param: string, clears: ReadonlyArray<string> = []) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedId = searchParams.get(param);
  const [openId, setOpenId] = useState(linkedId);
  const [followedId, setFollowedId] = useState(linkedId);

  if (linkedId !== followedId) {
    setFollowedId(linkedId);

    if (linkedId !== null) {
      setOpenId(linkedId);
    }
  }

  const open = (id: string | null) => {
    setOpenId(id);

    // Dropped from the address, so following the same link opens it again.
    if (linkedId !== null) {
      void setSearchParams(
        (params) => {
          for (const name of [param, ...clears]) {
            params.delete(name);
          }

          return params;
        },
        { replace: true, preserveScroll: true },
      );
    }
  };

  return [openId, open] as const;
};
