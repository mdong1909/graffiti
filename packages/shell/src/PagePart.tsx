import { Pending } from "@graffiti/ui/loading/Pending";
import { RowList } from "@graffiti/ui/RowList";
import { UnreachableServiceRow } from "@graffiti/ui/UnreachableServiceRow";
import type { ComponentProps, ReactNode } from "react";

import { FailureBoundary } from "./errors/FailureBoundary.tsx";
import { QuietFailure } from "./errors/QuietFailure.tsx";
import { RetriedFailure } from "./errors/RetriedFailure.tsx";
import type { PartFailure, PartRequest } from "./errors/RetriedFailure.tsx";

/** What a part looks like once it failed. */
type PagePartFailed =
  | {
      /** What didn't load, for people: "Reactions", for "Reactions didn’t load" with Retry. */
      missing: string;
      /** The part's own mark on that row, such as its service's logo. A warning, by default. */
      mark?: ReactNode | undefined;
      /** What the row sits in. A card of its own, by default. */
      frame?: ((row: ReactNode) => ReactNode) | undefined;
      failed?: undefined;
      because?: undefined;
    }
  | {
      /**
       * What to draw instead of that row: what the page already knew ("Started by" with no name),
       * or, from a function, something with the failure's own Retry (`UnreachableFact`).
       */
      failed:
        | Exclude<ReactNode, null | undefined | boolean>
        | ((failure: PartFailure) => ReactNode);
      /** What it calls the part, for the failures Send feedback attaches, when it says it failed. */
      missing?: string | undefined;
      because?: undefined;
    }
  | {
      /** Nothing at all, which looks like there's nothing to show. */
      failed: null;
      /** Why nobody needs to know it failed: "Sending works without it". */
      because: string;
      missing?: undefined;
    };

export type PagePartProps = PagePartFailed &
  Pick<ComponentProps<typeof Pending>, "label" | "match" | "clientOnly" | "detail" | "children"> & {
    /**
     * What it is, for the app's log and development's label: "Reactions". Written in code, never
     * read from data, since it leaves the browser.
     */
    name: string;
    /** What it reads, which Retry reads again. `null` when it reads nothing. */
    request: PartRequest;
    /** What shows while it waits, usually the part itself with no data. */
    fallback: ReactNode;
    /** What the part is about: when it changes, a part that failed is drawn again. */
    resetKey?: string | number | undefined;
  };

/**
 * A part of a page that reads data of its own: it waits, fails, and asks again by itself, and the
 * rest of the page stays as it is.
 *
 * While it waits it draws `fallback`, as `Pending` does. When it fails it says "Reactions didn’t
 * load" in its place, with Retry, which reads `request` again and draws the part once that's in. It
 * also asks by itself, once a minute at first and then every five, only while the tab is in view,
 * and never once the server has refused or has no such record. When the part's code didn't load,
 * Retry loads the page again. A record that's missing inside a part never makes the page say it
 * doesn't exist.
 *
 * ```tsx
 * <PagePart name="Reactions" missing={REACTIONS()} request={reactionsRequest(key)} fallback={<ReactionsRow />}>
 *   <Reactions />
 * </PagePart>
 * ```
 */
export function PagePart({
  name,
  request,
  resetKey,
  missing,
  mark,
  frame = card,
  failed,
  because: _because,
  children,
  ...waiting
}: PagePartProps & { mark?: ReactNode; frame?: (row: ReactNode) => ReactNode }) {
  const draw = (failure: PartFailure) => {
    if (failed === undefined && missing !== undefined) {
      return frame(<UnreachableServiceRow mark={mark} missing={missing} retry={failure.retry} />);
    }
    return typeof failed === "function" ? (
      failed(failure)
    ) : (
      <QuietFailure name={name} failure={failure}>
        {failed}
      </QuietFailure>
    );
  };
  return (
    <FailureBoundary
      failed={{ kind: "part", name }}
      where={missing}
      resetKey={resetKey}
      look={(failure) => (
        <RetriedFailure failure={failure} request={request}>
          {draw}
        </RetriedFailure>
      )}
    >
      <Pending {...waiting}>{children}</Pending>
    </FailureBoundary>
  );
}

function card(row: ReactNode) {
  return <RowList bordered>{row}</RowList>;
}
