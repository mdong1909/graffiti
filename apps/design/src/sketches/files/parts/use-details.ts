import { useEffect, useState } from "react";

import type { EstateFile } from "./estate-files";

const LOAD_MS = 1200;

/** An open file's details, which come a moment after it on home, as they do in the app. Files has them already. */
export const useDetails = (file: EstateFile | undefined, isOnHome: boolean) => {
  const id = file?.id ?? null;
  const [tries, setTries] = useState(NO_TRIES);

  if (tries.id !== id) {
    setTries({ ...NO_TRIES, id });
  }

  const { started, ended } = tries;

  useEffect(() => {
    if (id === null || started === ended) {
      return;
    }

    const timer = setTimeout(() => setTries({ id, started, ended: started }), LOAD_MS);

    return () => clearTimeout(timer);
  }, [id, started, ended]);

  const isIn = !isOnHome || ended > (file?.failsAtFirst ? 1 : 0);

  return {
    isIn,
    hasFailed: !isIn && ended > 0,
    retry: () => setTries((current) => ({ ...current, started: current.ended + 1 })),
  };
};

const NO_TRIES: Tries = {
  id: null,
  started: 1,
  ended: 0,
};

type Tries = {
  /** The file they're for. */
  id: string | null;
  started: number;
  ended: number;
};
