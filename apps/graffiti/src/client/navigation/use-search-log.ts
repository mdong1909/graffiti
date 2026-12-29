import type { TLogSearchInput } from "@graffiti/shared/search/log.ts";
import { useEffect, useRef, useState } from "react";
import { useFateClient, view } from "react-fate";

import type { LoggedSearch } from "~/server/fate/server";

// Long enough to have read the results, so the pauses while typing a word aren't searches of their own.
const READ_MS = 2000;

type UseSearchLogOptions = {
  /** Already trimmed. */
  words: string;
  resultCount: number;
  /** Everything answered for these words, so the count is right. Never, for someone whose searches aren't logged. */
  isAnswered: boolean;
};

/**
 * Logs a search once: with what was picked, or as one that led nowhere when its results were read and the words then
 * changed or the box was left.
 */
export const useSearchLog = ({ words, resultCount, isAnswered }: UseSearchLogOptions) => {
  const fate = useFateClient();
  const [isFocused, setIsFocused] = useState(false);
  const isRead = useRef(false);
  // Coming back to the same results, as from the tab one opened in, is no new search, so only what came of it first
  // is kept.
  const isLogged = useRef(false);

  /** Not logged before everything answered, when the count would be wrong. */
  const onPick = (picked: NonNullable<TLogSearchInput["picked"]>) => {
    if (isAnswered && !isLogged.current) {
      isLogged.current = true;
      sendLog(fate, { query: words, resultCount, picked });
    }
  };

  useEffect(() => {
    if (words === "" || !isAnswered || !isFocused) {
      return;
    }

    const timer = setTimeout(() => {
      isRead.current = true;
    }, READ_MS);

    return () => {
      clearTimeout(timer);

      if (isRead.current && !isLogged.current) {
        isLogged.current = true;
        sendLog(fate, { query: words, resultCount, picked: null });
      }

      isRead.current = false;
    };
  }, [fate, words, resultCount, isAnswered, isFocused]);

  useEffect(
    () => () => {
      isLogged.current = false;
    },
    [words],
  );

  return {
    onFocus: () => setIsFocused(true),
    onBlur: () => setIsFocused(false),
    onPick,
  };
};

// Losing one is fine, and nobody searching should hear of it.
const sendLog = (fate: ReturnType<typeof useFateClient>, input: TLogSearchInput) => {
  void fate.mutations.search.log({ input, view: LoggedSearchView }).catch(() => {});
};

const LoggedSearchView = view<LoggedSearch>()({
  id: true,
});
