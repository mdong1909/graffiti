import { useEffect, useState } from "react";

import { getPdfPath } from "./filed-contracts";
import type { FiledContract } from "./filed-contracts";
import { loadPdfText } from "./load-pdf";

/** The words inside each contract's PDFs, by contract, for the search. Empty until they are read. */
export const usePdfText = (contracts: ReadonlyArray<Pick<FiledContract, "id" | "files">>) => {
  const [texts, setTexts] = useState<ReadonlyMap<string, string>>(new Map());

  useEffect(() => {
    let isCancelled = false;

    const read = async () => {
      const entries = await Promise.all(
        contracts.map(async (contract) => {
          const files = await Promise.all(
            contract.files.map(async (_, index) => await loadPdfText(getPdfPath(contract, index))),
          );

          return [contract.id, files.join(" ")] as const;
        }),
      );

      if (!isCancelled) {
        setTexts(new Map(entries));
      }
    };

    // Without them, the search still covers everything else.
    read().catch(() => {});

    return () => {
      isCancelled = true;
    };
  }, [contracts]);

  return texts;
};
