import { whenIdle } from "@graffiti/client/long-list/idle.ts";
import { useEffect } from "react";
import { useFateClient } from "react-fate";

import { isSavingData } from "./is-saving-data";

type LoadPicturesOptions = {
  hasFiles: boolean;
  hasHome: boolean;
};

/**
 * Loads what Files and home show first, pictures included, once the browser has nothing else to do, so going to either
 * waits for nothing. Only these two, because people who share an address share the rate limit of `/fate`, and what the
 * open page has read already isn't asked for again.
 */
export const useLoadPictures = ({ hasFiles, hasHome }: LoadPicturesOptions) => {
  const fate = useFateClient();

  useEffect(() => {
    if (isSavingData()) {
      return;
    }

    const load = async () => {
      const { loadFiles, loadHome } = await import("./load-pictures");

      await Promise.all([hasHome && loadHome(fate), hasFiles && loadFiles(fate)]);
    };

    return whenIdle(() => {
      // Each page asks again when it's opened, and says when that fails.
      load().catch(() => {});
    });
  }, [fate, hasFiles, hasHome]);
};
