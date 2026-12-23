import { Center, Loader } from "@mantine/core";
import type { ReactNode } from "react";
import { FatePage } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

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
export const AppFatePage = ({
  status,
  snapshot,
  record,
  preview,
  missing,
  children,
}: AppFatePageProps) => {
  const loading = preview ?? (
    <Center className={classes.loading}>
      <Loader />
    </Center>
  );
  const notFound = missing ?? <GenericErrorLayout errorCode={404} />;

  if (status === "found") {
    return (
      <FatePage
        status="found"
        snapshot={snapshot}
        record={record}
        preview={loading}
        missing={notFound}
        unavailable={null}
      >
        {children}
      </FatePage>
    );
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
