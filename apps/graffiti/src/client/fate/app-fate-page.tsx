import { useHydrated } from "@graffiti/client/useHydrated.ts";
import { Center, Loader } from "@mantine/core";
import { useMemo } from "react";
import type { ReactNode } from "react";
import { FatePage } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";
import type { VoidFateSnapshot } from "void-fate/server";

import type { FatePageLoaderData } from "../../shared/fate-page";
import { GenericErrorLayout } from "../layouts/generic-error-layout";

import classes from "./app-fate-page.module.css";

type AppFatePageProps = FatePageLoaderData & {
  /**
   * What the page is about (a team's url, an envelope's id). A new value starts the page fresh.
   */
  record: string | number;
  /**
   * Shown while a client navigation loads. A spinner when left out.
   */
  preview?: ReactNode;
  missing?: ReactNode;
  children: (mode: FatePageMode) => ReactNode;
};

/**
 * `FatePage` from `void-fate/react` with the app's defaults: a spinner while a client navigation loads, the
 * 404 layout for a missing record, and nothing for `unavailable` (loaders redirect signed-out users first).
 */
export const AppFatePage = ({ snapshot, record, preview, missing, children }: AppFatePageProps) => {
  const isHydrated = useHydrated();
  // fate tells one snapshot from another by identity, so the same text has to give the same object.
  const parsedSnapshot = useMemo(
    () => (snapshot === null ? null : parseSnapshot(snapshot)),
    [snapshot],
  );

  const loading = preview ?? (
    <Center className={classes.loading}>
      <Loader />
    </Center>
  );
  const notFound = missing ?? <GenericErrorLayout errorCode={404} />;

  if (parsedSnapshot) {
    return (
      <FatePage
        status="found"
        snapshot={parsedSnapshot}
        record={record}
        preview={loading}
        missing={notFound}
        unavailable={null}
      >
        {children}
      </FatePage>
    );
  }

  // A full page load without its data. Only the browser can fetch it, so the server draws what it shows meanwhile.
  if (!isHydrated) {
    return loading;
  }

  return (
    <FatePage
      status="navigated"
      record={record}
      preview={loading}
      missing={notFound}
      unavailable={null}
    >
      {children}
    </FatePage>
  );
};

const parseSnapshot = (text: string) => {
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- `loadFatePage` writes this text, and fate checks it as it reads it.
  const snapshot: VoidFateSnapshot = JSON.parse(text);

  return snapshot;
};
