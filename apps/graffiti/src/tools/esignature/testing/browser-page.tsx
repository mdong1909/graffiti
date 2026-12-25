import { RouterContext } from "@void/react";
import { useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { FateClient, createClient } from "react-fate";

import examplePdf from "../../../../../../assets/example.pdf?url";

/** Read before `fetch` is stubbed. */
export const loadExamplePdf = async () => await (await fetch(examplePdf)).blob();

/** Holds a save open until the test lets it go. */
export const makeGate = () => {
  let open: (() => void) | undefined;

  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });

  return { opened, open: () => open?.() };
};

type PageWithoutServerProps = {
  /** Answers what the page reads and writes. Every fate request fails when left out. */
  fate?: ComponentProps<typeof FateClient>["client"];
  /** The address the page opens on. Links and searches change it, and draw the same page. */
  address?: string;
  children: ReactNode;
};

/** A page's surroundings, without a server: nothing leaves the page. */
export const PageWithoutServer = ({
  fate = NO_FATE,
  address = "/",
  children,
}: PageWithoutServerProps) => {
  const [url, setUrl] = useState(() => new URL(address, "http://localhost"));

  const visit = async (to: object | string) => {
    if (typeof to !== "string") {
      throw new Error("Only an address can be opened here");
    }

    setUrl((current) => new URL(to, current));

    return null;
  };

  return (
    <RouterContext
      value={{
        ...ROUTER,
        url,
        path: url.pathname,
        query: url.searchParams,
        visit,
      }}
    >
      <FateClient client={fate}>{children}</FateClient>
      <output data-testid="address" hidden>
        {url.pathname + url.search}
      </output>
    </RouterContext>
  );
};

const NO_FATE = createClient({
  roots: {},
  types: [],
  transport: { fetchById: async () => await Promise.reject(new Error("There is no server")) },
});

const ROUTER = {
  params: {},
  page: null,
  _hoverDelay: 0,
  refresh: async () => null,
  prefetch: async () => null,
  flush: () => {},
  flushAll: () => {},
  isPrefetched: () => false,
};
