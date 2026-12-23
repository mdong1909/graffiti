import { usePartRetry } from "@graffiti/client/errors/usePartRetry.ts";
import type { PartRetry } from "@graffiti/client/errors/usePartRetry.ts";
import { isMissingScript } from "@graffiti/shared/errors/describe.ts";
import { isRefusedRead } from "@graffiti/shared/fate/refusedRead.ts";
import type { Request } from "@nkzw/fate";
import { useState } from "react";
import type { ReactNode } from "react";
import { useFateClient } from "react-fate";

import type { CaughtFailure } from "./FailureBoundary.tsx";
import { reloadPage } from "./reloadPage.ts";

/**
 * What a part reads from fate, so Retry can read it again: its request, or each of them. `null` is
 * for a part that reads nothing, which can only be drawn again.
 */
export type PartRequest = Request | ReadonlyArray<Request> | null;

/** A failure a part of a page draws, and how to ask for the part again. */
export interface PartFailure extends CaughtFailure {
  retry: PartRetry;
}

interface RetriedFailureProps {
  failure: CaughtFailure;
  children: (failure: PartFailure) => ReactNode;
}

/**
 * Gives what stands in a failed part's place its Retry. fate keeps a failed read and throws it again
 * however often its component is drawn, until a new read of the same request works, so Retry reads
 * `request` again and then draws the part. It asks by itself too, unless the server refused or has
 * no such record. When the part's code didn't load, Retry loads the page again.
 */
export function RetriedFailure({
  request,
  ...props
}: RetriedFailureProps & { request: PartRequest }) {
  return request === null ? (
    <RedrawnFailure {...props} read={null} />
  ) : (
    <RereadFailure {...props} request={request} />
  );
}

/** Kept apart, since a part that reads nothing may be drawn where there's no fate client. */
function RereadFailure({
  request,
  ...props
}: RetriedFailureProps & { request: NonNullable<PartRequest> }) {
  const fate = useFateClient();
  const requests: ReadonlyArray<Request> = isRequestList(request) ? request : [request];
  return (
    <RedrawnFailure
      {...props}
      read={async () => {
        await Promise.all(requests.map((each) => fate.request(each, { mode: "network-only" })));
      }}
    />
  );
}

function RedrawnFailure({
  failure,
  read,
  children,
}: RetriedFailureProps & { read: (() => Promise<void>) | null }) {
  // What the last try was told, which may be that there's no use asking.
  const [last, setLast] = useState<{ failure: string; error: unknown } | null>(null);
  const error = last?.failure === failure.reference ? last.error : failure.error;
  const scriptMissing = isMissingScript(failure.error);
  const retry = usePartRetry(
    async () => {
      if (scriptMissing) {
        await reloadPage();
      }
      try {
        await read?.();
      } catch (error_) {
        setLast({ failure: failure.reference, error: error_ });
        throw error_;
      }
      failure.redraw();
    },
    { alone: read !== null && !scriptMissing && !isRefusedRead(error), before: failure.redraws },
  );
  return children({ ...failure, retry });
}

function isRequestList(request: NonNullable<PartRequest>): request is ReadonlyArray<Request> {
  return Array.isArray(request);
}
