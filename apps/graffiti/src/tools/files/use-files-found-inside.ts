import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";

import { fileSearchRequest, FileSearchView } from "./views";
import type { FileRow } from "./views";

const NONE: ReadonlyArray<string> = [];

/**
 * The files the server finds for the words, which has what is written inside them. None until it answers, or when it
 * can't: the page finds the ones whose details match by itself. Asked again when `files` change, as when one is
 * uploaded, replaced or renamed.
 */
export const useFilesFoundInside = (words: string, files: ReadonlyArray<FileRow>) => {
  const fate = useFateClient();
  const [found, setFound] = useState({ words: "", ids: NONE });

  // The list is a new array on every render, so its contents say when it changed.
  const listed = words === "" ? "" : JSON.stringify(files);

  useEffect(() => {
    if (words === "") {
      return;
    }

    let isCurrent = true;

    const search = async () => {
      const { fileSearch } = await fate.request(fileSearchRequest(words), { mode: "network-only" });

      if (!fileSearch) {
        return;
      }

      const { data } = await fate.readView(FileSearchView, fileSearch);

      if (isCurrent) {
        setFound({ words, ids: data.fileIds });
      }
    };

    search().catch(() => {});

    return () => {
      isCurrent = false;
    };
  }, [fate, words, listed]);

  return found.words === words ? found.ids : NONE;
};
