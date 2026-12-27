import { toArrayBufferBytes } from "@graffiti/shared/bytes.ts";
import { MAX_BID_BYTES, MAX_BID_MB, PDF_MAGIC } from "@graffiti/shared/tenders/bid-limits.ts";

import { isSignedPdf } from "../files/is-signed-pdf";

export const prepareBid = async (files: ReadonlyArray<File>): Promise<File | string> => {
  if (files.reduce((total, file) => total + file.size, 0) > MAX_BID_BYTES) {
    return `Choose up to ${MAX_BID_MB} MB of PDFs in total.`;
  }
  for (const file of files) {
    if ((await file.slice(0, PDF_MAGIC.length).text()) !== PDF_MAGIC) {
      return "Only PDFs can be sent";
    }
  }
  if (files.length === 1) {
    return files[0];
  }

  const { PDF } = await import("@libpdf/core");
  const combined = PDF.create();
  for (const file of files) {
    try {
      const source = await PDF.load(new Uint8Array(await file.arrayBuffer()));
      if (source.isEncrypted || source.recoveredViaBruteForce || !source.getPageCount()) {
        return `Can’t combine ${file.name}. Choose an unlocked, readable PDF.`;
      }
      if (isSignedPdf(source)) {
        return `Combining ${file.name} would invalidate its digital signature. Send it alone or combine unsigned copies.`;
      }
      source.getForm()?.flatten();
      await combined.copyPagesFrom(
        source,
        Array.from({ length: source.getPageCount() }, (_, index) => index),
      );
    } catch {
      return `Can’t combine ${file.name}. Check that it opens without a password.`;
    }
  }
  const bytes = await combined.save();
  if (bytes.byteLength > MAX_BID_BYTES) {
    return `The combined PDF exceeds ${MAX_BID_MB} MB. Choose smaller files.`;
  }
  return new File([toArrayBufferBytes(bytes)], "Combined bid.pdf", { type: "application/pdf" });
};
