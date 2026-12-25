import { RouterContext } from "@void/react";
import type { ReactNode } from "react";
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

/** A page's surroundings, without a server: nothing leaves the page, and every fate request fails. */
export const PageWithoutServer = ({ children }: { children: ReactNode }) => (
  <RouterContext value={ROUTER}>
    <FateClient client={fate}>{children}</FateClient>
  </RouterContext>
);

const fate = createClient({
  roots: {},
  types: [],
  transport: { fetchById: async () => await Promise.reject(new Error("There is no server")) },
});

const ROUTER = {
  url: new URL("http://localhost/"),
  path: "/",
  query: new URLSearchParams(),
  params: {},
  page: null,
  _hoverDelay: 0,
  visit: async () => null,
  refresh: async () => null,
  prefetch: async () => null,
  flush: () => {},
  flushAll: () => {},
  isPrefetched: () => false,
};
