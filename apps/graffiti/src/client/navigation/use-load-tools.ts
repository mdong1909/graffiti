import { useEffect } from "react";

import type { Tool } from "~/tools/define";

const PAGES_DIR = "../../../pages/(tools)";

// A glob can't name the folder `(tools)`: its parentheses mean something else there.
const PAGES = import.meta.glob(["../../../pages/*/index.tsx", "../../../pages/*/*/index.tsx"]);

/**
 * Downloads the code of each tool's page in the background, one at a time once the browser has nothing else to do, so
 * the first click on a tool doesn't wait for it. Only the code: `prefetch={["mount"]}` on the links would also ask
 * `/fate` for every tool's data on each page load, and people who share an address share its rate limit.
 */
export const useLoadTools = (tools: ReadonlyArray<Tool>) => {
  const paths = tools.map(({ href }) => href).join(" ");

  useEffect(() => {
    if (isSavingData()) {
      return;
    }

    let isStopped = false;

    const loadAll = async () => {
      await whenIdle();

      if (isStopped) {
        return;
      }

      // Void downloads this small script on the first visit, and asks for the page's data only once it's here.
      await import("void-fate/prefetch-context").catch(() => null);

      for (const path of paths.split(" ")) {
        await whenIdle();

        if (isStopped) {
          return;
        }

        // Following the link tries again, and says so when it fails.
        await PAGES[getPageFile(path)]?.().catch(() => null);
      }
    };

    void loadAll();

    return () => {
      isStopped = true;
    };
  }, [paths]);
};

const getPageFile = (path: string) => `${PAGES_DIR}${path === "/" ? "" : path}/index.tsx`;

const whenIdle = async () =>
  await new Promise<void>((resolve) => {
    // Safari has no `requestIdleCallback`.
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(() => resolve(), { timeout: 2000 });
    } else {
      setTimeout(resolve, 200);
    }
  });

/** Chromium's data saver, which Void's prefetching respects too. */
const isSavingData = () =>
  "connection" in navigator &&
  typeof navigator.connection === "object" &&
  navigator.connection !== null &&
  "saveData" in navigator.connection &&
  navigator.connection.saveData === true;
