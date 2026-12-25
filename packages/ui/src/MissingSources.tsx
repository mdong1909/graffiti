/// <reference types="fbtee/ReactTypes.d.ts" />
import { usePartRetry } from "@graffiti/client/errors/usePartRetry.ts";
import { fbs } from "fbtee";
import type { ReactNode } from "react";

import { PartlyLoadedRow } from "./PartlyLoadedRow.tsx";
import type { MissingFromList } from "./PartlyLoadedRow.tsx";

/**
 * First in a list drawn from several sources, such as the Inbox's or a search's, when some couldn't
 * be read: "7 of 9 sources loaded", and which didn't. One row, however many are down.
 */
export function MissingSources({
  mark,
  missing,
  of: total,
  onRetry,
}: {
  /** The list's own mark at 28px. */
  mark: ReactNode;
  missing: ReadonlyArray<Pick<MissingFromList, "id" | "mark" | "name">>;
  /** How many sources the list reads for the viewer. */
  of: number;
  /** Reads them again. */
  onRetry: () => Promise<void>;
}) {
  return (
    <PartlyLoadedRow
      mark={mark}
      title={fbs(
        [
          fbs.param("loaded", total - missing.length),
          " of ",
          fbs.plural("source", total, { name: "total", many: "sources", showCount: "yes" }),
          " loaded",
        ],
        "Row in the Inbox, or over search results, when some of what they list from couldn't be read: 7 of 9 sources loaded",
      )}
      reading={fbs(
        [
          "Reading ",
          fbs.plural("more source", missing.length, { many: "more sources", showCount: "yes" }),
        ],
        "Row in the Inbox, or over search results, while it asks again for what couldn't be read: Reading 2 more sources",
      )}
      missing={missing.map((source) => ({
        ...source,
        why: fbs("Didn’t answer", "Beside a source that couldn't be read, why it's missing"),
      }))}
      retry={usePartRetry(onRetry)}
    />
  );
}
