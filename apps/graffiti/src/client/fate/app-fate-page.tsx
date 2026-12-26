import { useHydrated } from "@graffiti/client/useHydrated.ts";
import { KeepScreen, PromptSuspense } from "@graffiti/ui/loading/PromptSuspense";
import { Center, Loader } from "@mantine/core";
import { useRouter } from "@void/react";
import { useMemo } from "react";
import type { ReactNode } from "react";
import { FatePage } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";
import type { VoidFateSnapshot } from "void-fate/server";

import type { FatePageLoaderData } from "../../shared/fate-page";
import { SessionEndedBoundary } from "../auth/session-ended";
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
 *
 * After a click, the page the person is leaving stays up for a moment. The new one replaces it as soon as its data is
 * in, or the spinner does when that takes longer.
 */
export const AppFatePage = ({ snapshot, record, preview, missing, children }: AppFatePageProps) => {
  const isHydrated = useHydrated();
  const { prefetchSignal } = useRouter();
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

  // A full page load without its data. Only the browser can fetch it, so the server draws what it shows meanwhile.
  if (!parsedSnapshot && !isHydrated) {
    return loading;
  }

  return (
    <SessionEndedBoundary>
      <PromptSuspense fallback={loading} patience={prefetchSignal && getPatience(prefetchSignal)}>
        <FatePage
          {...(parsedSnapshot
            ? { status: "found", snapshot: parsedSnapshot }
            : { status: "navigated" })}
          record={record}
          preview={<KeepScreen />}
          missing={notFound}
          unavailable={null}
        >
          {children}
        </FatePage>
      </PromptSuspense>
    </SessionEndedBoundary>
  );
};

/** Void's signal for the visit is the one thing about it that stays the same while React tries the page again. */
const getPatience = (visit: AbortSignal) => {
  const known = patienceByVisit.get(visit);

  if (known) {
    return known;
  }

  const patience = new Promise<void>((resolve) => {
    setTimeout(resolve, SPINNER_DELAY_MS);
  });

  patienceByVisit.set(visit, patience);

  return patience;
};

const patienceByVisit = new WeakMap<AbortSignal, Promise<void>>();

const SPINNER_DELAY_MS = 300;

const parseSnapshot = (text: string) => {
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- `loadFatePage` writes this text, and fate checks it as it reads it.
  const snapshot: VoidFateSnapshot = JSON.parse(text);

  return snapshot;
};
