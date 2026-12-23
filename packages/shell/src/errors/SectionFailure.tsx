import { errorDebugText } from "./copy.ts";
import { useErrorReporting } from "./ErrorReporting.tsx";
import { recentFailure } from "./FailureBoundary.tsx";
import type { PartFailure } from "./RetriedFailure.tsx";
import { SectionError } from "./SectionError.tsx";

/** A section's error card (`SectionError`) for a failure a boundary caught, with all it can say. */
export function SectionFailure({
  name,
  failure,
}: {
  /** The section, as its heading reads: "Incidents". */
  name: string;
  failure: PartFailure;
}) {
  const { debugContext, onReport } = useErrorReporting();
  const { error, reference, at } = failure;
  return (
    <SectionError
      name={name}
      reference={reference}
      detail={import.meta.env.DEV ? error.message : null}
      debugText={async () =>
        errorDebugText({
          reference,
          status: null,
          url: `${window.location.href} (${name})`,
          at,
          message: error.message,
          stack: error.stack ?? null,
          context: debugContext ? await debugContext() : null,
        })
      }
      retry={failure.retry}
      onReport={onReport && (() => onReport(recentFailure(failure, name)))}
    />
  );
}
