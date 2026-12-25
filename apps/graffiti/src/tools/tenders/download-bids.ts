import { downloadFile } from "@graffiti/client/download-file.ts";
import { toArrayBufferBytes } from "@graffiti/shared/bytes.ts";

import { getBidFileNames, toFileName } from "./get-bid-file-names";
import { formatBidPdfPath } from "./paths";
import type { TenderRow } from "./views";

/** Saves every bid of a closed tender in one zip. Made in the browser, since the Worker couldn't hold them all at once. */
export const downloadBids = async ({ title, vendors }: Pick<TenderRow, "title" | "vendors">) => {
  const { zipSync } = await import("fflate");
  const bids = vendors.flatMap(({ name, bid }) => (bid ? [{ vendor: name, ...bid }] : []));
  const names = getBidFileNames(bids);
  const files: Record<string, Uint8Array> = {};

  for (const [index, { id }] of bids.entries()) {
    const response = await fetch(formatBidPdfPath(id));

    if (!response.ok) {
      throw new Error(`Couldn't read bid ${id}: ${response.status}`);
    }

    files[names[index]] = new Uint8Array(await response.arrayBuffer());
  }

  downloadFile({
    filename: `${toFileName(title)} - bids.zip`,
    // PDFs are already compressed.
    data: new Blob([toArrayBufferBytes(zipSync(files, { level: 0 }))], { type: "application/zip" }),
  });
};
